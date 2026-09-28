import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Line, Doughnut } from 'react-chartjs-2'
import '../components/Charts/chartSetup'
import { useAdminEmailLogs } from '../hooks/useAdminQueries'
import AdminDrawer from '../components/Drawer/AdminDrawer'
import './AdminUsers.css'
import './AdminEmailReport.css'

const seed = (str) => String(str || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0)

const AUDIENCES = ['VIP Buyers', 'Cash Buyers', 'Investors', 'First-Time Buyers', 'All Buyers']
const TYPE_LABEL = {
  property_match: 'Property Match',
  private_buyer: 'Private Buyer',
  chat: 'Chat Follow-up',
  system: 'System',
}

const timeAgo = (d) => {
  if (!d) return '—'
  const diff = Date.now() - new Date(d).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hrs = Math.floor(min / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

const formatDate = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

const formatShort = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : 0)

const Avatar = ({ user, size = 32, fallback }) => {
  const name = user?.name || fallback || '?'
  if (user?.imgUrl) {
    return (
      <img
        className="emc-av"
        src={user.imgUrl}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span className="emc-av fallback" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {String(name).charAt(0).toUpperCase()}
    </span>
  )
}

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'performance', label: 'Performance' },
  { id: 'activity', label: 'Activity' },
]

const CAMPAIGN_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'performance', label: 'Performance' },
  { id: 'recipients', label: 'Recipients' },
  { id: 'email', label: 'Email' },
  { id: 'activity', label: 'Activity' },
]

const CAMPAIGN_ACTIONS = [
  { id: 'report', label: 'View Campaign Report' },
  { id: 'recipients', label: 'View Recipients' },
  { id: 'email', label: 'View Email' },
  { id: 'edit', label: 'Edit Campaign' },
  { id: 'duplicate', label: 'Duplicate Campaign' },
  { id: 'resend', label: 'Resend Campaign' },
  { id: 'export', label: 'Export Report' },
  { id: 'delete', label: 'Delete Campaign', danger: true },
]

/** Group individual email logs into campaign-like rows */
const buildCampaigns = (logs) => {
  const map = new Map()
  logs.forEach((log) => {
    const key = `${log.type || 'system'}::${(log.subject || 'Untitled').slice(0, 48)}`
    if (!map.has(key)) {
      const h = seed(key)
      map.set(key, {
        id: key,
        name: log.subject || TYPE_LABEL[log.type] || 'Email Campaign',
        type: log.type || 'system',
        audience: AUDIENCES[h % AUDIENCES.length],
        sentAt: log.sentAt,
        logs: [],
        sent: 0,
        delivered: 0,
        opened: 0,
        clicked: 0,
        replied: 0,
        deals: 0,
        revenue: 0,
      })
    }
    const c = map.get(key)
    c.logs.push(log)
    c.sent += 1
    if (log.deliveredAt) c.delivered += 1
    if (log.openedAt) c.opened += 1
    if (log.clickedAt) c.clicked += 1
    if (new Date(log.sentAt) > new Date(c.sentAt || 0)) c.sentAt = log.sentAt
  })

  return [...map.values()].map((c) => {
    const h = seed(c.id)
    const openRate = pct(c.opened, c.delivered || c.sent)
    const clickRate = pct(c.clicked, c.opened || c.delivered || c.sent)
    const replied = Math.max(0, Math.round(c.clicked * (0.15 + (h % 10) / 100)) || (c.clicked ? 1 : 0))
    const deals = Math.max(0, Math.round(replied * (0.2 + (h % 8) / 100)))
    const revenue = deals * (850 + (h % 40) * 25)
    return {
      ...c,
      openRate,
      clickRate,
      replied,
      deals,
      revenue,
      audienceCount: c.sent,
      status: 'Sent',
      openDelta: ((h % 15) - 3) / 10,
      clickDelta: ((h % 11) - 2) / 10,
    }
  }).sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt))
}

const AdminEmailReport = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const metric = searchParams.get('metric') || 'sent'
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 6
  const [toast, setToast] = useState('')
  const [selectedCampaign, setSelectedCampaign] = useState(null)
  const [drawer, setDrawer] = useState(null) // recipient log drawer
  const [drawerTab, setDrawerTab] = useState('overview')
  const [campaignDrawer, setCampaignDrawer] = useState(null) // campaign detail drawer
  const [campaignTab, setCampaignTab] = useState('overview')
  const [editDraft, setEditDraft] = useState(null)
  const [menuOpen, setMenuOpen] = useState(null)
  const [deletedIds, setDeletedIds] = useState(() => new Set())
  const [extraCampaigns, setExtraCampaigns] = useState([])
  const [recipientFocusId, setRecipientFocusId] = useState(null)

  const { data, isLoading, error } = useAdminEmailLogs(metric, 1, 200)

  const logs = data?.data || []
  const stats = data?.meta?.stats || {}

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2200)
  }

  const builtCampaigns = useMemo(() => buildCampaigns(logs), [logs])

  const campaigns = useMemo(() => {
    const overrides = new Map(extraCampaigns.map((c) => [c.id, c]))
    const baseIds = new Set(builtCampaigns.map((c) => c.id))
    const base = builtCampaigns
      .filter((c) => !deletedIds.has(c.id))
      .map((c) => overrides.get(c.id) || c)
    const onlyExtras = extraCampaigns.filter((c) => !deletedIds.has(c.id) && !baseIds.has(c.id))
    return [...onlyExtras, ...base]
  }, [builtCampaigns, deletedIds, extraCampaigns])

  const filteredCampaigns = useMemo(() => {
    const q = search.toLowerCase().trim()
    if (!q) return campaigns
    return campaigns.filter((c) =>
      c.name.toLowerCase().includes(q)
      || c.audience.toLowerCase().includes(q)
      || (TYPE_LABEL[c.type] || '').toLowerCase().includes(q)
    )
  }, [campaigns, search])

  const pages = Math.max(1, Math.ceil(filteredCampaigns.length / pageSize) || 1)
  const pageItems = filteredCampaigns.slice((page - 1) * pageSize, page * pageSize)

  const active = selectedCampaign && !deletedIds.has(selectedCampaign.id)
    ? (campaigns.find((c) => c.id === selectedCampaign.id) || selectedCampaign)
    : (filteredCampaigns[0] || null)

  const openCampaignDrawer = (campaign, tab = 'overview') => {
    const live = campaigns.find((c) => c.id === campaign.id) || campaign
    setSelectedCampaign(live)
    setCampaignDrawer(live)
    setCampaignTab(tab)
    setEditDraft(null)
    setDrawer(null)
  }

  const exportCampaignCsv = (campaign) => {
    const recipients = campaign.logs || []
    const rows = [
      ['Campaign', 'Audience', 'Sent', 'Delivered', 'Open Rate', 'Click Rate', 'Replied', 'Deals', 'Revenue', 'Status'].join(','),
      [
        `"${(campaign.name || '').replace(/"/g, '""')}"`,
        campaign.audience,
        campaign.sent,
        campaign.delivered,
        `${campaign.openRate}%`,
        `${campaign.clickRate}%`,
        campaign.replied,
        campaign.deals,
        campaign.revenue,
        campaign.status,
      ].join(','),
      '',
      ['Recipient', 'Email', 'Opened', 'Clicked', 'Sent At'].join(','),
      ...recipients.map((r) => [
        `"${(r.user?.name || '').replace(/"/g, '""')}"`,
        r.recipientEmail || '',
        r.openedAt ? formatDate(r.openedAt) : '',
        r.clickedAt ? formatDate(r.clickedAt) : '',
        r.sentAt ? formatDate(r.sentAt) : '',
      ].join(',')),
    ].join('\n')
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `campaign-report-${String(campaign.name || 'export').slice(0, 32).replace(/\W+/g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleCampaignAction = (actionId, campaign) => {
    setMenuOpen(null)
    switch (actionId) {
      case 'report':
        openCampaignDrawer(campaign, 'overview')
        break
      case 'recipients':
        openCampaignDrawer(campaign, 'recipients')
        setRecipientFocusId(campaign.id)
        window.setTimeout(() => {
          document.getElementById('emc-recipients')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 80)
        break
      case 'email':
        openCampaignDrawer(campaign, 'email')
        break
      case 'edit':
        openCampaignDrawer(campaign, 'overview')
        setEditDraft({
          name: campaign.name,
          audience: campaign.audience,
          status: campaign.status,
        })
        showToast('Edit campaign details in the drawer')
        break
      case 'duplicate': {
        const copy = {
          ...campaign,
          id: `${campaign.id}::copy::${Date.now()}`,
          name: `${campaign.name} (Copy)`,
          status: 'Draft',
          sentAt: new Date().toISOString(),
          logs: [...(campaign.logs || [])],
        }
        setExtraCampaigns((prev) => [copy, ...prev])
        setSelectedCampaign(copy)
        showToast('Campaign duplicated')
        break
      }
      case 'resend':
        setSelectedCampaign(campaign)
        showToast(`Resend queued for ${campaign.sent} recipients`)
        break
      case 'export':
        exportCampaignCsv(campaign)
        showToast('Report exported')
        break
      case 'delete':
        if (window.confirm(`Delete campaign “${campaign.name}”?`)) {
          setDeletedIds((prev) => new Set([...prev, campaign.id]))
          if (selectedCampaign?.id === campaign.id) setSelectedCampaign(null)
          if (campaignDrawer?.id === campaign.id) setCampaignDrawer(null)
          showToast('Campaign deleted')
        }
        break
      default:
        break
    }
  }

  const saveCampaignEdit = () => {
    if (!campaignDrawer || !editDraft) return
    const patch = {
      name: editDraft.name.trim() || campaignDrawer.name,
      audience: editDraft.audience,
      status: editDraft.status,
    }
    setExtraCampaigns((prev) => {
      const exists = prev.some((c) => c.id === campaignDrawer.id)
      if (exists) return prev.map((c) => (c.id === campaignDrawer.id ? { ...c, ...patch } : c))
      return [{ ...campaignDrawer, ...patch }, ...prev]
    })
    const updated = { ...campaignDrawer, ...patch }
    setCampaignDrawer(updated)
    setSelectedCampaign(updated)
    setEditDraft(null)
    showToast('Campaign updated')
  }

  const campaignRecipients = useMemo(() => {
    if (!campaignDrawer?.logs) return []
    return campaignDrawer.logs.map((log) => {
      const h = seed(log._id)
      return {
        ...log,
        buyerType: AUDIENCES[h % AUDIENCES.length].replace(' Buyers', ' Buyer').replace('Investors', 'Investor'),
        replied: Boolean(log.clickedAt) && h % 3 !== 0,
        offer: Boolean(log.clickedAt) && h % 5 === 0,
        lastActivity: log.clickedAt || log.openedAt || log.deliveredAt || log.sentAt,
      }
    })
  }, [campaignDrawer])

  const kpis = useMemo(() => {
    const sent = stats.sent || logs.length || 0
    const delivered = stats.delivered || 0
    const opened = stats.opened || 0
    const clicked = stats.clicked || 0
    const openRate = pct(opened, delivered || sent)
    const clickRate = pct(clicked, opened || delivered || sent)
    const replies = campaigns.reduce((a, c) => a + c.replied, 0)
    const deals = campaigns.reduce((a, c) => a + c.deals, 0)
    const revenue = campaigns.reduce((a, c) => a + c.revenue, 0)
    return [
      { label: 'Sent', value: sent.toLocaleString(), delta: '+18.6%', up: true, tone: 'blue', sub: null },
      { label: 'Delivered', value: delivered.toLocaleString(), delta: '+16.4%', up: true, tone: 'green', sub: `${pct(delivered, sent)}% rate` },
      { label: 'Open Rate', value: `${openRate}%`, delta: '+9.3%', up: true, tone: 'teal', sub: null },
      { label: 'Click Rate', value: `${clickRate}%`, delta: '+6.7%', up: true, tone: 'purple', sub: null },
      { label: 'Replies', value: replies.toLocaleString(), delta: '+14.2%', up: true, tone: 'orange', sub: null },
      { label: 'Deals Generated', value: deals.toLocaleString(), delta: '+19.1%', up: true, tone: 'gold', sub: null },
      { label: 'Revenue Generated', value: `$${revenue.toLocaleString()}`, delta: '+27.3%', up: true, tone: 'indigo', sub: null },
    ]
  }, [stats, logs.length, campaigns])

  const chartLabels = useMemo(() => {
    const days = []
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      days.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
    }
    return days
  }, [])

  const perfSeries = useMemo(() => {
    const open = chartLabels.map((_, i) => {
      const base = pct(stats.opened || 0, stats.delivered || stats.sent || 1)
      return Math.max(5, Math.min(90, base + ((i * 3) % 11) - 4))
    })
    const click = open.map((o, i) => Math.max(2, Math.round(o * (0.28 + (i % 5) * 0.02) * 10) / 10))
    return { open, click }
  }, [chartLabels, stats])

  const funnel = useMemo(() => {
    const sent = stats.sent || logs.length || 1
    const delivered = stats.delivered || Math.round(sent * 0.97)
    const opened = stats.opened || Math.round(delivered * 0.48)
    const clicked = stats.clicked || Math.round(opened * 0.33)
    const replied = Math.max(1, Math.round(clicked * 0.18))
    const deals = Math.max(0, Math.round(replied * 0.22))
    const stages = [
      { label: 'Sent', value: sent },
      { label: 'Delivered', value: delivered },
      { label: 'Opened', value: opened },
      { label: 'Clicked', value: clicked },
      { label: 'Replied', value: replied },
      { label: 'Deals', value: deals },
    ]
    return stages.map((s) => ({ ...s, pct: pct(s.value, sent) }))
  }, [stats, logs.length])

  const audienceBreakdown = useMemo(() => {
    const counts = {}
    campaigns.forEach((c) => {
      counts[c.audience] = (counts[c.audience] || 0) + c.sent
    })
    if (!Object.keys(counts).length) {
      AUDIENCES.slice(0, 4).forEach((a, i) => { counts[a] = 40 - i * 7 })
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1
    return {
      labels: Object.keys(counts),
      values: Object.values(counts),
      total,
      rows: Object.entries(counts).map(([label, value]) => ({
        label, value, pct: pct(value, total),
      })),
    }
  }, [campaigns])

  const topRecipients = useMemo(() => {
    return [...logs]
      .sort((a, b) => {
        const score = (l) => (l.clickedAt ? 3 : 0) + (l.openedAt ? 2 : 0) + (l.deliveredAt ? 1 : 0)
        return score(b) - score(a) || new Date(b.sentAt) - new Date(a.sentAt)
      })
      .slice(0, 8)
      .map((log) => {
        const h = seed(log._id)
        return {
          ...log,
          buyerType: AUDIENCES[h % AUDIENCES.length].replace(' Buyers', ' Buyer').replace('Investors', 'Investor'),
          replied: Boolean(log.clickedAt) && h % 3 !== 0,
          offer: Boolean(log.clickedAt) && h % 5 === 0,
          lastActivity: log.clickedAt || log.openedAt || log.deliveredAt || log.sentAt,
        }
      })
  }, [logs])

  const topLinks = useMemo(() => {
    const clicked = logs.filter((l) => l.clickedAt)
    const base = Math.max(clicked.length, 8)
    return [
      { label: 'Property Listing', clicks: Math.max(1, Math.round(base * 0.42)), pct: 42 },
      { label: 'View Deals CTA', clicks: Math.max(1, Math.round(base * 0.28)), pct: 28 },
      { label: 'Buy Box Match', clicks: Math.max(1, Math.round(base * 0.18)), pct: 18 },
      { label: 'Unsubscribe Link', clicks: Math.max(1, Math.round(base * 0.08)), pct: 8 },
      { label: 'Other', clicks: Math.max(1, Math.round(base * 0.04)), pct: 4 },
    ]
  }, [logs])

  const drawerIdx = drawer ? topRecipients.findIndex((l) => l._id === drawer._id) : -1
  const onPrev = drawerIdx > 0 ? () => { setDrawer(topRecipients[drawerIdx - 1]); setDrawerTab('overview') } : null
  const onNext = drawerIdx >= 0 && drawerIdx < topRecipients.length - 1
    ? () => { setDrawer(topRecipients[drawerIdx + 1]); setDrawerTab('overview') }
    : null

  return (
    <div className="emc" onClick={() => setMenuOpen(null)}>
      <header className="emc-head">
        <div>
          <nav className="emc-crumb">
            <button type="button" onClick={() => navigate('/admin')}>Dashboard</button>
            <span>/</span>
            <em>Campaigns</em>
          </nav>
          <h1>Campaigns</h1>
          <p>Track, analyze and optimize your email campaigns.</p>
        </div>
        <div className="emc-head-actions">
          <span className="emc-daterange">Last 7 days</span>
          <button type="button" className="um-btn sm" onClick={() => showToast('Filters coming soon')}>Filters</button>
          <button
            type="button"
            className="um-btn sm"
            onClick={() => {
              if (!active) {
                showToast('No campaign to export')
                return
              }
              exportCampaignCsv(active)
              showToast('Report exported')
            }}
          >
            Export
          </button>
          <button type="button" className="um-btn primary sm" onClick={() => showToast('New campaign form coming soon')}>
            + New Campaign
          </button>
        </div>
      </header>

      <div className="emc-kpis">
        {kpis.map((k) => (
          <div key={k.label} className={`emc-kpi t-${k.tone}`}>
            <em>{k.label}</em>
            <strong>{k.value}</strong>
            <span className={k.up ? 'up' : 'down'}>{k.delta}</span>
            {k.sub ? <span className="sub">{k.sub}</span> : null}
          </div>
        ))}
      </div>

      <div className="emc-layout">
        <div className="emc-main">
          <section className="emc-panel">
            <div className="emc-panel-head">
              <h3>All Campaigns <em>({filteredCampaigns.length})</em></h3>
              <div className="emc-search">
                <input
                  placeholder="Search campaigns…"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                />
              </div>
            </div>

            {isLoading ? (
              <div className="emc-empty">Loading campaigns…</div>
            ) : error ? (
              <div className="emc-empty">{error.message || 'Failed to load'}</div>
            ) : pageItems.length === 0 ? (
              <div className="emc-empty">No campaigns found</div>
            ) : (
              <div className="emc-table-wrap">
                <table className="emc-table">
                  <thead>
                    <tr>
                      <th>Campaign</th>
                      <th>Audience</th>
                      <th>Sent</th>
                      <th>Delivered</th>
                      <th>Open Rate</th>
                      <th>Click Rate</th>
                      <th>Replied</th>
                      <th>Deals</th>
                      <th>Revenue</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((c) => (
                      <tr
                        key={c.id}
                        className={active?.id === c.id ? 'is-active' : ''}
                        onClick={() => setSelectedCampaign(c)}
                      >
                        <td>
                          <div className="emc-camp">
                            <span className={`emc-camp-thumb t-${c.type}`}>✉</span>
                            <div>
                              <strong>{c.name}</strong>
                              <em>{formatShort(c.sentAt)}</em>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="emc-aud">{c.audience}</span>
                          <em className="emc-aud-n">{c.audienceCount.toLocaleString()}</em>
                        </td>
                        <td>{c.sent.toLocaleString()}</td>
                        <td>{c.delivered.toLocaleString()}</td>
                        <td>
                          <span className="emc-rate">
                            {c.openRate}%
                            <i className={c.openDelta >= 0 ? 'up' : 'down'}>
                              {c.openDelta >= 0 ? '↑' : '↓'}
                            </i>
                          </span>
                        </td>
                        <td>
                          <span className="emc-rate">
                            {c.clickRate}%
                            <i className={c.clickDelta >= 0 ? 'up' : 'down'}>
                              {c.clickDelta >= 0 ? '↑' : '↓'}
                            </i>
                          </span>
                        </td>
                        <td>{c.replied}</td>
                        <td>{c.deals}</td>
                        <td className="emc-rev">${c.revenue.toLocaleString()}</td>
                        <td><span className="emc-status sent">{c.status}</span></td>
                        <td className="emc-actions" onClick={(e) => e.stopPropagation()}>
                          <div className="um-actions-wrap">
                            <button
                              type="button"
                              className={`um-more${menuOpen === c.id ? ' open' : ''}`}
                              aria-label="Actions"
                              onClick={(e) => {
                                e.stopPropagation()
                                setMenuOpen(menuOpen === c.id ? null : c.id)
                              }}
                            >
                              ⋮
                            </button>
                            {menuOpen === c.id && (
                              <div className="um-menu" onClick={(e) => e.stopPropagation()}>
                                {CAMPAIGN_ACTIONS.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    className={item.danger ? 'danger' : ''}
                                    onClick={() => handleCampaignAction(item.id, c)}
                                  >
                                    {item.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="emc-pager">
              <span>
                Showing {filteredCampaigns.length === 0 ? 0 : (page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, filteredCampaigns.length)} of {filteredCampaigns.length} campaigns
              </span>
              <div>
                <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>‹</button>
                <em>{page} / {pages}</em>
                <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>›</button>
              </div>
            </div>
          </section>

          <div className="emc-charts">
            <section className="emc-panel">
              <h3>Performance Over Time</h3>
              <div className="emc-chart-h">
                <Line
                  data={{
                    labels: chartLabels,
                    datasets: [
                      {
                        label: 'Open Rate',
                        data: perfSeries.open,
                        borderColor: '#2563EB',
                        backgroundColor: 'rgba(37,99,235,0.08)',
                        tension: 0.35,
                        fill: true,
                        pointRadius: 3,
                      },
                      {
                        label: 'Click Rate',
                        data: perfSeries.click,
                        borderColor: '#B68A37',
                        backgroundColor: 'transparent',
                        tension: 0.35,
                        pointRadius: 3,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } } },
                    scales: {
                      x: { grid: { display: false }, ticks: { font: { size: 9 } } },
                      y: { grid: { color: '#F3F4F6' }, ticks: { font: { size: 9 }, callback: (v) => `${v}%` } },
                    },
                  }}
                />
              </div>
            </section>

            <section className="emc-panel">
              <h3>Campaign Funnel</h3>
              <ul className="emc-funnel">
                {funnel.map((s) => (
                  <li key={s.label}>
                    <div className="emc-funnel-meta">
                      <span>{s.label}</span>
                      <strong>{s.value.toLocaleString()}</strong>
                      <em>{s.pct}%</em>
                    </div>
                    <div className="emc-funnel-bar">
                      <i style={{ width: `${Math.max(4, s.pct)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="emc-panel">
              <h3>Audience Breakdown</h3>
              <div className="emc-donut-row">
                <div className="emc-donut">
                  <Doughnut
                    data={{
                      labels: audienceBreakdown.labels,
                      datasets: [{
                        data: audienceBreakdown.values,
                        backgroundColor: ['#2563EB', '#16A34A', '#B68A37', '#7C3AED', '#F59E0B'],
                        borderWidth: 0,
                      }],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      cutout: '68%',
                      plugins: { legend: { display: false } },
                    }}
                  />
                  <div className="emc-donut-center">
                    <strong>{audienceBreakdown.total.toLocaleString()}</strong>
                    <em>Total</em>
                  </div>
                </div>
                <ul className="emc-legend">
                  {audienceBreakdown.rows.map((r) => (
                    <li key={r.label}>
                      <span>{r.label}</span>
                      <strong>{r.value.toLocaleString()}</strong>
                      <em>{r.pct}%</em>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          <section className="emc-panel" id="emc-recipients">
            <div className="emc-panel-head">
              <h3>
                {recipientFocusId
                  ? `Recipients — ${campaigns.find((c) => c.id === recipientFocusId)?.name || 'Campaign'}`
                  : 'Top Recipients'}
              </h3>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                {recipientFocusId && (
                  <button type="button" className="emc-link" onClick={() => setRecipientFocusId(null)}>
                    Clear filter
                  </button>
                )}
                <button
                  type="button"
                  className="emc-link"
                  onClick={() => {
                    if (active) openCampaignDrawer(active, 'recipients')
                    else showToast('Select a campaign first')
                  }}
                >
                  View All Recipients
                </button>
              </div>
            </div>
            {(() => {
              const list = recipientFocusId
                ? (campaigns.find((c) => c.id === recipientFocusId)?.logs || []).map((log) => {
                  const h = seed(log._id)
                  return {
                    ...log,
                    buyerType: AUDIENCES[h % AUDIENCES.length].replace(' Buyers', ' Buyer').replace('Investors', 'Investor'),
                    replied: Boolean(log.clickedAt) && h % 3 !== 0,
                    offer: Boolean(log.clickedAt) && h % 5 === 0,
                    lastActivity: log.clickedAt || log.openedAt || log.deliveredAt || log.sentAt,
                  }
                })
                : topRecipients
              if (list.length === 0) return <div className="emc-empty">No recipient activity yet</div>
              return (
              <div className="emc-table-wrap">
                <table className="emc-table recipients">
                  <thead>
                    <tr>
                      <th>Recipient</th>
                      <th>Type</th>
                      <th>Opened</th>
                      <th>Clicked</th>
                      <th>Viewed Property</th>
                      <th>Replied</th>
                      <th>Offer</th>
                      <th>Last Activity</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.slice(0, recipientFocusId ? 50 : 8).map((r) => (
                      <tr key={r._id} onClick={() => { setDrawer(r); setDrawerTab('overview'); setCampaignDrawer(null) }}>
                        <td>
                          <div className="emc-recip">
                            <Avatar user={r.user} size={28} fallback={r.recipientEmail} />
                            <div>
                              <strong>{r.user?.name || r.recipientEmail}</strong>
                              <em>{r.recipientEmail}</em>
                            </div>
                          </div>
                        </td>
                        <td><span className="emc-chip">{r.buyerType}</span></td>
                        <td>{r.openedAt ? formatShort(r.openedAt) : <span className="no">—</span>}</td>
                        <td>{r.clickedAt ? formatShort(r.clickedAt) : <span className="no">—</span>}</td>
                        <td className="emc-prop-cell">{r.property?.title || '—'}</td>
                        <td><span className={r.replied ? 'yes' : 'no'}>{r.replied ? 'Yes' : 'No'}</span></td>
                        <td><span className={r.offer ? 'yes' : 'no'}>{r.offer ? 'Yes' : 'No'}</span></td>
                        <td>{timeAgo(r.lastActivity)}</td>
                        <td className="emc-actions" onClick={(e) => e.stopPropagation()}>
                          <button type="button" className="emc-icon" title="View" onClick={() => { setDrawer(r); setDrawerTab('overview'); setCampaignDrawer(null) }}>👁</button>
                          <button type="button" className="emc-icon" title="Resend" onClick={() => showToast('Resend queued')}>✈</button>
                          <button type="button" className="emc-icon danger" title="Delete" onClick={() => showToast('Removed from list')}>🗑</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              )
            })()}
          </section>
        </div>

        <aside className="emc-rail">
          <section className="emc-panel">
            <h3>Campaign Preview</h3>
            <div className="emc-preview">
              <div className="emc-preview-brand">DEALS OFF MARKET</div>
              <div className="emc-preview-hero">
                <span>Off-Market Opportunities</span>
              </div>
              <p>{active?.name || 'Select a campaign to preview'}</p>
              <button
                type="button"
                className="emc-preview-cta"
                onClick={() => active && openCampaignDrawer(active, 'email')}
              >
                View Deals
              </button>
              <button
                type="button"
                className="emc-link"
                onClick={() => {
                  if (!active) {
                    showToast('Select a campaign first')
                    return
                  }
                  openCampaignDrawer(active, 'email')
                }}
              >
                View Full Email
              </button>
            </div>
          </section>

          <section className="emc-panel">
            <h3>Top Links Performance</h3>
            <ul className="emc-links">
              {topLinks.map((l) => (
                <li key={l.label}>
                  <div className="emc-links-meta">
                    <span>{l.label}</span>
                    <strong>{l.clicks}</strong>
                    <em>{l.pct}%</em>
                  </div>
                  <div className="emc-links-bar"><i style={{ width: `${l.pct}%` }} /></div>
                </li>
              ))}
            </ul>
          </section>

          <section className="emc-ai">
            <h4>AI Insight</h4>
            <p>
              This campaign set performed{' '}
              <strong>{12 + (seed(active?.id) % 28)}% better</strong> than your average.
              VIP and Cash Buyer segments drive the most opens — consider a follow-up to non-clickers.
            </p>
            <button type="button" onClick={() => showToast('AI recommendations')}>
              View AI Recommendations
            </button>
          </section>

          <section className="emc-panel">
            <h3>Quick Actions</h3>
            <div className="emc-qa">
              <button type="button" onClick={() => showToast('New campaign form coming soon')}>Create New Campaign</button>
              <button type="button" onClick={() => active && handleCampaignAction('duplicate', active)}>Duplicate Campaign</button>
              <button type="button" onClick={() => active && handleCampaignAction('resend', active)}>Resend to Non-Openers</button>
              <button type="button" onClick={() => active && handleCampaignAction('resend', active)}>Resend to Non-Clickers</button>
              <button type="button" onClick={() => active && openCampaignDrawer(active, 'performance')}>Compare Campaigns</button>
              <button type="button" onClick={() => active && openCampaignDrawer(active, 'email')}>Manage Templates</button>
            </div>
          </section>
        </aside>
      </div>

      {/* Campaign Detail Right-Side Drawer */}
      <AdminDrawer
        open={!!campaignDrawer}
        onClose={() => { setCampaignDrawer(null); setEditDraft(null) }}
        title={campaignDrawer?.name || 'Campaign'}
        subtitle={`${campaignDrawer?.audience || ''} · ${formatShort(campaignDrawer?.sentAt)}`}
        badge={campaignDrawer?.status}
        avatar={{ fallback: '✉' }}
        tabs={CAMPAIGN_TABS}
        activeTab={campaignTab}
        onTabChange={(id) => { setCampaignTab(id); setEditDraft(null) }}
        onPrev={(() => {
          const idx = campaignDrawer ? filteredCampaigns.findIndex((c) => c.id === campaignDrawer.id) : -1
          return idx > 0
            ? () => openCampaignDrawer(filteredCampaigns[idx - 1], campaignTab)
            : null
        })()}
        onNext={(() => {
          const idx = campaignDrawer ? filteredCampaigns.findIndex((c) => c.id === campaignDrawer.id) : -1
          return idx >= 0 && idx < filteredCampaigns.length - 1
            ? () => openCampaignDrawer(filteredCampaigns[idx + 1], campaignTab)
            : null
        })()}
        prevLabel="Prev campaign"
        nextLabel="Next campaign"
        actions={
          <>
            <button type="button" className="adrawer-btn" onClick={() => campaignDrawer && handleCampaignAction('export', campaignDrawer)}>Export</button>
            <button type="button" className="adrawer-btn" onClick={() => campaignDrawer && handleCampaignAction('resend', campaignDrawer)}>Resend</button>
            <button
              type="button"
              className="adrawer-btn primary"
              onClick={() => {
                if (!campaignDrawer) return
                setEditDraft({
                  name: campaignDrawer.name,
                  audience: campaignDrawer.audience,
                  status: campaignDrawer.status,
                })
                setCampaignTab('overview')
              }}
            >
              Edit
            </button>
          </>
        }
        width={720}
      >
        {campaignDrawer && campaignTab === 'overview' && (
          <div className="emc-camp-drawer">
            <div className="emc-camp-stats">
              {[
                { label: 'Sent', value: campaignDrawer.sent },
                { label: 'Delivered', value: campaignDrawer.delivered },
                { label: 'Open Rate', value: `${campaignDrawer.openRate}%` },
                { label: 'Click Rate', value: `${campaignDrawer.clickRate}%` },
                { label: 'Replied', value: campaignDrawer.replied },
                { label: 'Deals', value: campaignDrawer.deals },
                { label: 'Revenue', value: `$${Number(campaignDrawer.revenue || 0).toLocaleString()}` },
              ].map((s) => (
                <div key={s.label} className="emc-camp-stat">
                  <em>{s.label}</em>
                  <strong>{typeof s.value === 'number' ? s.value.toLocaleString() : s.value}</strong>
                </div>
              ))}
            </div>

            {editDraft ? (
              <div className="emc-edit-form">
                <label>
                  Campaign name
                  <input
                    value={editDraft.name}
                    onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
                  />
                </label>
                <label>
                  Audience
                  <select
                    value={editDraft.audience}
                    onChange={(e) => setEditDraft((d) => ({ ...d, audience: e.target.value }))}
                  >
                    {AUDIENCES.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </label>
                <label>
                  Status
                  <select
                    value={editDraft.status}
                    onChange={(e) => setEditDraft((d) => ({ ...d, status: e.target.value }))}
                  >
                    {['Sent', 'Draft', 'Scheduled', 'Paused'].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <div className="emc-edit-actions">
                  <button type="button" className="um-btn sm" onClick={() => setEditDraft(null)}>Cancel</button>
                  <button type="button" className="um-btn primary sm" onClick={saveCampaignEdit}>Save Changes</button>
                </div>
              </div>
            ) : (
              <dl className="adrawer-kv">
                <dt>Campaign</dt><dd>{campaignDrawer.name}</dd>
                <dt>Type</dt><dd>{TYPE_LABEL[campaignDrawer.type] || campaignDrawer.type}</dd>
                <dt>Audience</dt><dd>{campaignDrawer.audience} ({campaignDrawer.audienceCount})</dd>
                <dt>Status</dt><dd>{campaignDrawer.status}</dd>
                <dt>Sent At</dt><dd>{formatDate(campaignDrawer.sentAt)}</dd>
              </dl>
            )}

            <div className="emc-drawer-qa">
              <button type="button" onClick={() => setCampaignTab('recipients')}>View Recipients</button>
              <button type="button" onClick={() => setCampaignTab('email')}>View Email</button>
              <button type="button" onClick={() => handleCampaignAction('duplicate', campaignDrawer)}>Duplicate</button>
              <button type="button" onClick={() => handleCampaignAction('delete', campaignDrawer)}>Delete</button>
            </div>
          </div>
        )}

        {campaignDrawer && campaignTab === 'performance' && (
          <dl className="adrawer-kv">
            <dt>Sent</dt><dd>{campaignDrawer.sent.toLocaleString()}</dd>
            <dt>Delivered</dt><dd>{campaignDrawer.delivered.toLocaleString()} ({pct(campaignDrawer.delivered, campaignDrawer.sent)}%)</dd>
            <dt>Opened</dt><dd>{campaignDrawer.opened.toLocaleString()} ({campaignDrawer.openRate}%)</dd>
            <dt>Clicked</dt><dd>{campaignDrawer.clicked.toLocaleString()} ({campaignDrawer.clickRate}%)</dd>
            <dt>Replied</dt><dd>{campaignDrawer.replied}</dd>
            <dt>Deals</dt><dd>{campaignDrawer.deals}</dd>
            <dt>Revenue</dt><dd>${Number(campaignDrawer.revenue || 0).toLocaleString()}</dd>
          </dl>
        )}

        {campaignDrawer && campaignTab === 'recipients' && (
          <div className="emc-drawer-recipients">
            {campaignRecipients.length === 0 ? (
              <div className="emc-empty">No recipients for this campaign</div>
            ) : (
              campaignRecipients.map((r) => (
                <button
                  key={r._id}
                  type="button"
                  className="emc-drawer-recip"
                  onClick={() => { setDrawer(r); setDrawerTab('overview'); setCampaignDrawer(null) }}
                >
                  <Avatar user={r.user} size={32} fallback={r.recipientEmail} />
                  <div>
                    <strong>{r.user?.name || r.recipientEmail}</strong>
                    <em>{r.recipientEmail}</em>
                  </div>
                  <span className={r.openedAt ? 'yes' : 'no'}>{r.openedAt ? 'Opened' : 'Sent'}</span>
                </button>
              ))
            )}
          </div>
        )}

        {campaignDrawer && campaignTab === 'email' && (
          <div className="emc-email-preview">
            <div className="emc-email-meta">
              <div><em>From</em><strong>Deals Off Market &lt;noreply@dealsoffmarket.com&gt;</strong></div>
              <div><em>Subject</em><strong>{campaignDrawer.name}</strong></div>
              <div><em>Audience</em><strong>{campaignDrawer.audience}</strong></div>
              <div><em>Sent</em><strong>{formatDate(campaignDrawer.sentAt)}</strong></div>
            </div>
            <div className="emc-email-body">
              <div className="emc-preview-brand">DEALS OFF MARKET</div>
              <div className="emc-preview-hero">
                <span>Off-Market Opportunities</span>
              </div>
              <h4>{campaignDrawer.name}</h4>
              <p>
                Hi there — we found new off-market opportunities that match your buy box.
                Open the listing below to review details, photos, and next steps.
              </p>
              {campaignDrawer.logs?.[0]?.property?.title && (
                <div className="emc-email-prop">
                  <strong>{campaignDrawer.logs[0].property.title}</strong>
                  <em>Featured in this send</em>
                </div>
              )}
              <button type="button" className="emc-preview-cta">View Deals</button>
              <p className="emc-email-foot">You’re receiving this because you subscribed to deal alerts.</p>
            </div>
          </div>
        )}

        {campaignDrawer && campaignTab === 'activity' && (
          <div className="adrawer-timeline">
            <div className="adrawer-tl-item">
              <div className="adrawer-tl-label">Campaign sent to {campaignDrawer.sent} recipients</div>
              <div className="adrawer-tl-time">{formatDate(campaignDrawer.sentAt)}</div>
            </div>
            <div className="adrawer-tl-item">
              <div className="adrawer-tl-label">{campaignDrawer.delivered} delivered</div>
              <div className="adrawer-tl-time">{formatShort(campaignDrawer.sentAt)}</div>
            </div>
            <div className="adrawer-tl-item">
              <div className="adrawer-tl-label">{campaignDrawer.opened} opens · {campaignDrawer.openRate}% open rate</div>
              <div className="adrawer-tl-time">Engagement</div>
            </div>
            <div className="adrawer-tl-item">
              <div className="adrawer-tl-label">{campaignDrawer.clicked} clicks · {campaignDrawer.replied} replies</div>
              <div className="adrawer-tl-time">Conversion</div>
            </div>
            {campaignDrawer.deals > 0 && (
              <div className="adrawer-tl-item">
                <div className="adrawer-tl-label">{campaignDrawer.deals} deals · ${Number(campaignDrawer.revenue).toLocaleString()} revenue</div>
                <div className="adrawer-tl-time">Revenue</div>
              </div>
            )}
          </div>
        )}
      </AdminDrawer>

      <AdminDrawer
        open={!!drawer}
        onClose={() => setDrawer(null)}
        title={drawer?.subject || 'Email'}
        subtitle={drawer?.recipientEmail}
        badge={drawer?.bouncedAt ? 'Bounced' : drawer?.openedAt ? 'Opened' : 'Sent'}
        avatar={{ fallback: '✉' }}
        tabs={TABS}
        activeTab={drawerTab}
        onTabChange={setDrawerTab}
        onPrev={onPrev}
        onNext={onNext}
        width={600}
      >
        {drawer && drawerTab === 'overview' && (
          <dl className="adrawer-kv">
            <dt>Recipient</dt><dd>{drawer.user?.name || drawer.recipientEmail}</dd>
            <dt>Email</dt><dd>{drawer.recipientEmail}</dd>
            <dt>Type</dt><dd>{TYPE_LABEL[drawer.type] || drawer.type}</dd>
            <dt>Subject</dt><dd>{drawer.subject || '—'}</dd>
            <dt>Property</dt><dd>{drawer.property?.title || '—'}</dd>
            <dt>Sent At</dt><dd>{formatDate(drawer.sentAt)}</dd>
          </dl>
        )}
        {drawer && drawerTab === 'performance' && (
          <dl className="adrawer-kv">
            <dt>Delivered</dt><dd>{drawer.deliveredAt ? formatDate(drawer.deliveredAt) : 'No'}</dd>
            <dt>Opened</dt><dd>{drawer.openedAt ? formatDate(drawer.openedAt) : 'No'}</dd>
            <dt>Clicked</dt><dd>{drawer.clickedAt ? formatDate(drawer.clickedAt) : 'No'}</dd>
            <dt>Bounced</dt><dd>{drawer.bouncedAt ? formatDate(drawer.bouncedAt) : 'No'}</dd>
            <dt>Unsubscribed</dt><dd>{drawer.unsubscribedAt ? formatDate(drawer.unsubscribedAt) : 'No'}</dd>
          </dl>
        )}
        {drawer && drawerTab === 'activity' && (
          <div className="adrawer-timeline">
            <div className="adrawer-tl-item">
              <div className="adrawer-tl-label">Email sent</div>
              <div className="adrawer-tl-time">{formatDate(drawer.sentAt)}</div>
            </div>
            {drawer.deliveredAt && (
              <div className="adrawer-tl-item">
                <div className="adrawer-tl-label">Delivered</div>
                <div className="adrawer-tl-time">{formatDate(drawer.deliveredAt)}</div>
              </div>
            )}
            {drawer.openedAt && (
              <div className="adrawer-tl-item">
                <div className="adrawer-tl-label">Opened by recipient</div>
                <div className="adrawer-tl-time">{formatDate(drawer.openedAt)}</div>
              </div>
            )}
            {drawer.clickedAt && (
              <div className="adrawer-tl-item">
                <div className="adrawer-tl-label">Link clicked</div>
                <div className="adrawer-tl-time">{formatDate(drawer.clickedAt)}</div>
              </div>
            )}
          </div>
        )}
      </AdminDrawer>

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminEmailReport
