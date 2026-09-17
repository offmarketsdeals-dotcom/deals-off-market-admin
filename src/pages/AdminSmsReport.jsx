import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Line, Doughnut } from 'react-chartjs-2'
import '../components/Charts/chartSetup'
import {
  useAdminControlCenter,
  useAdminUsers,
  useAdminProperties,
} from '../hooks/useAdminQueries'
import AdminDrawer from '../components/Drawer/AdminDrawer'
import './AdminUsers.css'
import './AdminSmsReport.css'

const seed = (str) => String(str || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0)

const CAMPAIGN_NAMES = [
  'Cleveland Cash Buyers Blast',
  'New Listing Alert — OH',
  'VIP Weekend Deals',
  'Buy Box Match Follow-up',
  'Price Drop Notification',
  'Showing Reminder',
]

const MSG_SNIPPETS = [
  'New off-market deal in your buy box. Reply YES to view.',
  'Price dropped on a matched property. Tap to open.',
  '3 new Cleveland listings match your criteria today.',
  'Your saved property just got an update. View now.',
  'Quick reminder: showing request received. Reply CONFIRM.',
  'VIP only: exclusive deal available for 24 hours.',
]

const MSG_TYPES = ['Alert', 'Follow-up', 'Promo', 'Reminder', 'Match']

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

const formatShort = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

const formatDay = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : 0)

const fakePhone = (h) => `+1 (216) ${String(500 + (h % 400)).padStart(3, '0')}-${String(1000 + (h % 8000)).padStart(4, '0')}`

const Avatar = ({ user, size = 32, fallback }) => {
  const name = user?.name || user?.fullName || fallback || '?'
  if (user?.imgUrl || user?.profileImage) {
    return (
      <img
        className="smsa-av"
        src={user.imgUrl || user.profileImage}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span className="smsa-av fallback" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {String(name).charAt(0).toUpperCase()}
    </span>
  )
}

const Check = ({ on }) => (
  <span className={`smsa-check ${on ? 'on' : 'off'}`} aria-label={on ? 'Yes' : 'No'}>
    {on ? '✓' : '—'}
  </span>
)

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'message', label: 'Message' },
  { id: 'timeline', label: 'Timeline' },
]

const AdminSmsReport = () => {
  const navigate = useNavigate()
  const [range, setRange] = useState('30D')
  const [campaignFilter, setCampaignFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [toast, setToast] = useState('')
  const [menuOpen, setMenuOpen] = useState(null)
  const [drawer, setDrawer] = useState(null)
  const [drawerTab, setDrawerTab] = useState('overview')
  const [logPage, setLogPage] = useState(1)
  const logPageSize = 8

  const { data: ccData } = useAdminControlCenter()
  const { data: usersData } = useAdminUsers(1, 40)
  const { data: propsData } = useAdminProperties(1, 40)

  const smsLive = ccData?.data?.sms || {}
  const users = usersData?.data || []
  const properties = propsData?.data || []

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2200)
  }

  const creditsRemaining = smsLive.remainingCredits ?? 18420

  const campaigns = useMemo(() => {
    return CAMPAIGN_NAMES.map((name, i) => {
      const h = seed(name)
      const sent = 800 + (h % 2200) + i * 180
      const delivered = Math.round(sent * (0.955 + (h % 30) / 1000))
      const failed = sent - delivered
      const replies = Math.round(delivered * (0.015 + (h % 20) / 1000))
      const clicks = Math.round(delivered * (0.02 + (h % 25) / 1000))
      const optOuts = Math.round(delivered * (0.002 + (h % 8) / 10000))
      const d = new Date()
      d.setDate(d.getDate() - (i * 2 + (h % 5)))
      return {
        id: `camp-${i}`,
        name,
        sent,
        delivered,
        deliveryRate: pct(delivered, sent),
        replies,
        clicks,
        optOuts,
        failed,
        date: d,
        type: MSG_TYPES[i % MSG_TYPES.length],
      }
    })
  }, [])

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (campaignFilter !== 'all' && c.id !== campaignFilter) return false
      if (typeFilter !== 'all' && c.type !== typeFilter) return false
      return true
    })
  }, [campaigns, campaignFilter, typeFilter])

  const logs = useMemo(() => {
    const pool = users.length ? users : Array.from({ length: 16 }, (_, i) => ({
      _id: `u${i}`,
      name: ['John Doe', 'Jason Williams', 'Sarah Chen', 'Mike Torres', 'Ava Brooks', 'Chris Patel'][i % 6],
      phone: null,
      email: `buyer${i}@mail.com`,
    }))
    const propPool = properties.length ? properties : [{ title: '9601 Silk Ave, Cleveland, OH' }]

    return pool.slice(0, 24).map((u, i) => {
      const h = seed(String(u._id) + i)
      const camp = campaigns[h % campaigns.length]
      const prop = propPool[h % propPool.length]
      const sentAt = new Date()
      sentAt.setHours(sentAt.getHours() - (i * 3 + (h % 8)))
      const delivered = h % 11 !== 0
      const clicked = delivered && h % 4 === 0
      const replied = delivered && h % 5 === 0
      const failed = !delivered
      let status = 'Delivered'
      if (failed) status = 'Failed'
      else if (replied) status = 'Replied'
      else if (clicked) status = 'Clicked'
      const deliveredAt = delivered ? new Date(sentAt.getTime() + 40000) : null
      return {
        id: `log-${u._id}-${i}`,
        user: u,
        phone: u.phone || fakePhone(h),
        campaign: camp.name,
        campaignId: camp.id,
        message: MSG_SNIPPETS[h % MSG_SNIPPETS.length],
        property: prop?.title || [prop?.address, prop?.city].filter(Boolean).join(', ') || '—',
        type: camp.type,
        sentAt,
        deliveredAt,
        clicked,
        replied,
        failed,
        status,
        date: sentAt,
      }
    }).sort((a, b) => b.sentAt - a.sentAt)
  }, [users, properties, campaigns])

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (campaignFilter !== 'all' && l.campaignId !== campaignFilter) return false
      if (typeFilter !== 'all' && l.type !== typeFilter) return false
      return true
    })
  }, [logs, campaignFilter, typeFilter])

  const logPages = Math.max(1, Math.ceil(filteredLogs.length / logPageSize) || 1)
  const logItems = filteredLogs.slice((logPage - 1) * logPageSize, logPage * logPageSize)

  const kpis = useMemo(() => {
    const sent = filteredCampaigns.reduce((a, c) => a + c.sent, 0) || 12450
    const delivered = filteredCampaigns.reduce((a, c) => a + c.delivered, 0) || 12180
    const failed = smsLive.hasLogs && smsLive.failed != null
      ? smsLive.failed
      : filteredCampaigns.reduce((a, c) => a + c.failed, 0) || 270
    const replies = filteredCampaigns.reduce((a, c) => a + c.replies, 0) || 248
    const clicks = filteredCampaigns.reduce((a, c) => a + c.clicks, 0) || 312
    const optOuts = smsLive.hasLogs && smsLive.optOuts != null
      ? smsLive.optOuts
      : filteredCampaigns.reduce((a, c) => a + c.optOuts, 0) || 36
    const deliveryRate = smsLive.hasLogs && smsLive.deliveryRate != null
      ? smsLive.deliveryRate
      : pct(delivered, sent)
    const creditsUsed = Math.max(0, 20450 - Number(creditsRemaining) || 2030)
    return [
      { label: 'Total Sent', value: sent.toLocaleString(), delta: '+14.5%', up: true, tone: 'blue' },
      { label: 'Delivered', value: delivered.toLocaleString(), delta: '+13.8%', up: true, tone: 'green' },
      { label: 'Delivery Rate', value: `${deliveryRate}%`, delta: '+0.2%', up: true, tone: 'teal' },
      { label: 'Failed', value: Number(failed).toLocaleString(), delta: '+5.2%', up: false, tone: 'red' },
      { label: 'Replies', value: replies.toLocaleString(), delta: '+12.4%', up: true, tone: 'purple' },
      { label: 'Link Clicks', value: clicks.toLocaleString(), delta: '+16.8%', up: true, tone: 'indigo' },
      { label: 'Opt-Outs', value: Number(optOuts).toLocaleString(), delta: '+8.4%', up: false, tone: 'orange' },
      { label: 'SMS Credits Used', value: Number(creditsUsed).toLocaleString(), delta: '+11.2%', up: true, tone: 'gold' },
    ]
  }, [filteredCampaigns, smsLive, creditsRemaining])

  const chartLabels = useMemo(() => {
    const n = range === '7D' ? 7 : range === '90D' ? 12 : 14
    const days = []
    for (let i = n - 1; i >= 0; i -= 1) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      days.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
    }
    return days
  }, [range])

  const perfSeries = useMemo(() => {
    const base = chartLabels.map((_, i) => 700 + ((i * 37) % 180))
    return {
      sent: base,
      delivered: base.map((v) => Math.round(v * 0.978)),
      failed: base.map((v) => Math.round(v * 0.022)),
      replies: base.map((v) => Math.round(v * 0.02)),
      clicks: base.map((v) => Math.round(v * 0.025)),
    }
  }, [chartLabels])

  const funnel = useMemo(() => {
    const sent = 12450
    const stages = [
      { label: 'Sent', value: sent },
      { label: 'Delivered', value: 12180 },
      { label: 'Link Clicked', value: 312 },
      { label: 'Replied', value: 248 },
      { label: 'Property Viewed', value: 186 },
      { label: 'Saved Property', value: 94 },
      { label: 'Offers Submitted', value: 28 },
    ]
    return stages.map((s) => ({ ...s, pct: pct(s.value, sent) }))
  }, [])

  const deliverability = useMemo(() => {
    const rate = smsLive.deliveryRate ?? 98.2
    return {
      rate,
      label: rate >= 97 ? 'Excellent' : rate >= 92 ? 'Good' : 'Needs Attention',
      failedRate: pct(smsLive.failed ?? 270, 12450),
      invalid: 42,
    }
  }, [smsLive])

  const insights = [
    { tone: 'green', title: 'Excellent Delivery', body: 'Delivery rate is above 97% across all campaigns this period.', action: 'View Insights' },
    { tone: 'blue', title: 'High Engagement', body: 'VIP Weekend Deals drove 2.4× more replies than average.', action: 'View Buyers' },
    { tone: 'orange', title: 'Opt-Outs Increased', body: 'Opt-outs rose 8.4%. Review promo frequency for Cash Buyers.', action: 'View Insights' },
  ]

  const topBuyers = useMemo(() => {
    return filteredLogs
      .filter((l) => l.clicked || l.replied)
      .slice(0, 6)
      .map((l) => ({
        ...l,
        clicks: (l.clicked ? 1 : 0) + (seed(l.id) % 4),
        replies: (l.replied ? 1 : 0) + (seed(l.id + 'r') % 3),
      }))
  }, [filteredLogs])

  const drawerIdx = drawer ? filteredLogs.findIndex((l) => l.id === drawer.id) : -1
  const onPrev = drawerIdx > 0 ? () => { setDrawer(filteredLogs[drawerIdx - 1]); setDrawerTab('overview') } : null
  const onNext = drawerIdx >= 0 && drawerIdx < filteredLogs.length - 1
    ? () => { setDrawer(filteredLogs[drawerIdx + 1]); setDrawerTab('overview') }
    : null

  return (
    <div className="smsa" onClick={() => setMenuOpen(null)}>
      <header className="smsa-head">
        <div>
          <nav className="smsa-crumb">
            <button type="button" onClick={() => navigate('/admin')}>Dashboard</button>
            <span>/</span>
            <em>SMS Analytics</em>
          </nav>
          <h1>SMS Analytics</h1>
          <p>Track SMS campaign performance and buyer engagement.</p>
        </div>
        <div className="smsa-head-actions">
          <div className="smsa-credits">
            SMS Credits: <strong>{Number(creditsRemaining).toLocaleString()}</strong> remaining
            <button type="button" className="um-btn sm" onClick={() => showToast('Buy credits')}>Buy Credits</button>
          </div>
          <button type="button" className="um-btn sm" onClick={() => showToast('Export started')}>Export</button>
          <button type="button" className="um-btn primary sm" onClick={() => showToast('Create SMS campaign')}>
            Create SMS Campaign
          </button>
        </div>
      </header>

      <div className="smsa-filters">
        <span className="smsa-daterange">Aug 1 – Aug 19, 2024</span>
        <select className="um-select sm" value={campaignFilter} onChange={(e) => { setCampaignFilter(e.target.value); setLogPage(1) }}>
          <option value="all">All Campaigns</option>
          {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="um-select sm" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setLogPage(1) }}>
          <option value="all">All Message Types</option>
          {MSG_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <button type="button" className="um-btn sm" onClick={() => showToast('More filters')}>More Filters</button>
      </div>

      <div className="smsa-kpis">
        {kpis.map((k) => (
          <div key={k.label} className={`smsa-kpi t-${k.tone}`}>
            <em>{k.label}</em>
            <strong>{k.value}</strong>
            <span className={k.up ? 'up' : 'down'}>{k.delta}</span>
          </div>
        ))}
      </div>

      <div className="smsa-layout">
        <div className="smsa-main">
          <section className="smsa-panel">
            <div className="smsa-panel-head">
              <h3>SMS Performance Over Time</h3>
              <div className="smsa-range">
                {['7D', '30D', '90D', 'Custom'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={range === r ? 'active' : ''}
                    onClick={() => (r === 'Custom' ? showToast('Custom range picker') : setRange(r))}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div className="smsa-chart-h">
              <Line
                data={{
                  labels: chartLabels,
                  datasets: [
                    { label: 'Sent', data: perfSeries.sent, borderColor: '#2563EB', tension: 0.35, pointRadius: 2, fill: false },
                    { label: 'Delivered', data: perfSeries.delivered, borderColor: '#16A34A', tension: 0.35, pointRadius: 2, fill: false },
                    { label: 'Failed', data: perfSeries.failed, borderColor: '#DC2626', tension: 0.35, pointRadius: 2, fill: false },
                    { label: 'Replies', data: perfSeries.replies, borderColor: '#7C3AED', tension: 0.35, pointRadius: 2, fill: false },
                    { label: 'Link Clicks', data: perfSeries.clicks, borderColor: '#B68A37', tension: 0.35, pointRadius: 2, fill: false },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } } },
                  scales: {
                    x: { grid: { display: false }, ticks: { font: { size: 9 } } },
                    y: { grid: { color: '#F3F4F6' }, ticks: { font: { size: 9 } }, beginAtZero: true },
                  },
                }}
              />
            </div>
          </section>

          <section className="smsa-panel">
            <div className="smsa-panel-head">
              <h3>Campaign Performance</h3>
            </div>
            <div className="smsa-table-wrap">
              <table className="smsa-table">
                <thead>
                  <tr>
                    <th>Campaign Name</th>
                    <th>Sent</th>
                    <th>Delivered</th>
                    <th>Delivery Rate</th>
                    <th>Replies</th>
                    <th>Link Clicks</th>
                    <th>Opt-Outs</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCampaigns.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong className="smsa-camp-name">{c.name}</strong>
                        <em className="smsa-camp-type">{c.type}</em>
                      </td>
                      <td>{c.sent.toLocaleString()}</td>
                      <td>{c.delivered.toLocaleString()}</td>
                      <td>{c.deliveryRate}%</td>
                      <td>{c.replies}</td>
                      <td>{c.clicks}</td>
                      <td>{c.optOuts}</td>
                      <td className="smsa-date">{formatDay(c.date)}</td>
                      <td className="smsa-actions" onClick={(e) => e.stopPropagation()}>
                        <div className="um-actions-wrap">
                          <button
                            type="button"
                            className={`um-more${menuOpen === c.id ? ' open' : ''}`}
                            aria-label="Actions"
                            onClick={() => setMenuOpen(menuOpen === c.id ? null : c.id)}
                          >
                            ⋮
                          </button>
                          {menuOpen === c.id && (
                            <div className="um-menu">
                              <button type="button" onClick={() => { setMenuOpen(null); setCampaignFilter(c.id); showToast(`Filtered: ${c.name}`) }}>View Logs</button>
                              <button type="button" onClick={() => { setMenuOpen(null); showToast('Duplicated') }}>Duplicate</button>
                              <button type="button" onClick={() => { setMenuOpen(null); showToast('Resend queued') }}>Resend</button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="smsa-panel">
            <div className="smsa-panel-head">
              <h3>Recent SMS Logs</h3>
              <button type="button" className="smsa-link" onClick={() => showToast('All SMS logs')}>
                View All SMS Logs
              </button>
            </div>
            <div className="smsa-table-wrap">
              <table className="smsa-table logs">
                <thead>
                  <tr>
                    <th>Buyer</th>
                    <th>Phone</th>
                    <th>Campaign</th>
                    <th>Message</th>
                    <th>Property</th>
                    <th>Sent</th>
                    <th>Delivered</th>
                    <th>Clicked</th>
                    <th>Replied</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {logItems.map((l) => (
                    <tr key={l.id} onClick={() => { setDrawer(l); setDrawerTab('overview') }}>
                      <td>
                        <div className="smsa-buyer">
                          <Avatar user={l.user} size={28} />
                          <strong>{l.user?.name || l.user?.fullName || 'Buyer'}</strong>
                        </div>
                      </td>
                      <td className="nowrap">{l.phone}</td>
                      <td><span className="smsa-chip">{l.campaign}</span></td>
                      <td><span className="smsa-trunc">{l.message}</span></td>
                      <td><span className="smsa-trunc">{l.property}</span></td>
                      <td className="nowrap">{formatShort(l.sentAt)}</td>
                      <td className="nowrap">{l.deliveredAt ? formatShort(l.deliveredAt) : '—'}</td>
                      <td><Check on={l.clicked} /></td>
                      <td><Check on={l.replied} /></td>
                      <td>
                        <span className={`smsa-status ${l.status.toLowerCase()}`}>{l.status}</span>
                      </td>
                      <td className="smsa-date nowrap">{formatDay(l.date)}</td>
                      <td className="smsa-actions" onClick={(e) => e.stopPropagation()}>
                        <div className="um-actions-wrap">
                          <button
                            type="button"
                            className={`um-more${menuOpen === l.id ? ' open' : ''}`}
                            aria-label="Actions"
                            onClick={() => setMenuOpen(menuOpen === l.id ? null : l.id)}
                          >
                            ⋮
                          </button>
                          {menuOpen === l.id && (
                            <div className="um-menu">
                              <button type="button" onClick={() => { setMenuOpen(null); setDrawer(l); setDrawerTab('overview') }}>View</button>
                              <button type="button" onClick={() => { setMenuOpen(null); showToast('Resend queued') }}>Resend</button>
                              <button type="button" onClick={() => { setMenuOpen(null); showToast('Copied message') }}>Copy Message</button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="smsa-pager">
              <span>
                Showing {filteredLogs.length === 0 ? 0 : (logPage - 1) * logPageSize + 1}–
                {Math.min(logPage * logPageSize, filteredLogs.length)} of {filteredLogs.length} logs
              </span>
              <div>
                <button type="button" disabled={logPage <= 1} onClick={() => setLogPage((p) => p - 1)}>‹</button>
                <em>{logPage} / {logPages}</em>
                <button type="button" disabled={logPage >= logPages} onClick={() => setLogPage((p) => p + 1)}>›</button>
              </div>
            </div>
          </section>
        </div>

        <aside className="smsa-rail">
          <section className="smsa-panel">
            <h3>SMS Funnel</h3>
            <ul className="smsa-funnel">
              {funnel.map((s) => (
                <li key={s.label}>
                  <div className="smsa-funnel-meta">
                    <span>{s.label}</span>
                    <strong>{s.value.toLocaleString()}</strong>
                    <em>{s.pct}%</em>
                  </div>
                  <div className="smsa-funnel-bar">
                    <i style={{ width: `${Math.max(3, Math.min(100, s.pct * (s.label === 'Sent' ? 1 : 2.2)))}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="smsa-panel smsa-health">
            <h3>Deliverability Health</h3>
            <div className="smsa-gauge-wrap">
              <div className="smsa-gauge">
                <Doughnut
                  data={{
                    labels: ['Healthy', 'Rest'],
                    datasets: [{
                      data: [deliverability.rate, Math.max(0, 100 - deliverability.rate)],
                      backgroundColor: ['#16A34A', '#E5E7EB'],
                      borderWidth: 0,
                    }],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '75%',
                    plugins: { legend: { display: false }, tooltip: { enabled: false } },
                  }}
                />
                <div className="smsa-gauge-center">
                  <strong>{deliverability.rate}%</strong>
                  <em>{deliverability.label}</em>
                </div>
              </div>
            </div>
            <div className="smsa-health-stats">
              <div><em>Failed Rate</em><strong>{deliverability.failedRate}%</strong></div>
              <div><em>Invalid Numbers</em><strong>{deliverability.invalid}</strong></div>
            </div>
          </section>

          <section className="smsa-panel">
            <h3>Smart SMS Insights</h3>
            <ul className="smsa-insights">
              {insights.map((ins) => (
                <li key={ins.title} className={`t-${ins.tone}`}>
                  <strong>{ins.title}</strong>
                  <p>{ins.body}</p>
                  <button type="button" onClick={() => showToast(ins.action)}>{ins.action}</button>
                </li>
              ))}
            </ul>
          </section>

          <section className="smsa-panel">
            <h3>Top Engaged Buyers</h3>
            <ul className="smsa-top">
              {topBuyers.map((b) => (
                <li key={b.id}>
                  <Avatar user={b.user} size={32} />
                  <div>
                    <strong>{b.user?.name || b.user?.fullName || 'Buyer'}</strong>
                    <em>{b.clicks} clicks · {b.replies} replies</em>
                  </div>
                </li>
              ))}
              {topBuyers.length === 0 && <li className="empty">No engagement yet</li>}
            </ul>
          </section>
        </aside>
      </div>

      <AdminDrawer
        open={!!drawer}
        onClose={() => setDrawer(null)}
        title={drawer?.user?.name || drawer?.user?.fullName || 'SMS Log'}
        subtitle={drawer?.phone}
        badge={drawer ? <span className={`smsa-status ${drawer.status.toLowerCase()}`}>{drawer.status}</span> : null}
        avatar={drawer?.user ? {
          src: drawer.user.imgUrl || drawer.user.profileImage,
          fallback: (drawer.user.name || '?').charAt(0),
        } : undefined}
        tabs={TABS}
        activeTab={drawerTab}
        onTabChange={setDrawerTab}
        onPrev={onPrev}
        onNext={onNext}
        width={560}
      >
        {drawer && drawerTab === 'overview' && (
          <dl className="adrawer-kv">
            <dt>Buyer</dt><dd>{drawer.user?.name || drawer.user?.fullName || '—'}</dd>
            <dt>Phone</dt><dd>{drawer.phone}</dd>
            <dt>Campaign</dt><dd>{drawer.campaign}</dd>
            <dt>Property</dt><dd>{drawer.property}</dd>
            <dt>Status</dt><dd>{drawer.status}</dd>
            <dt>Sent</dt><dd>{formatShort(drawer.sentAt)}</dd>
            <dt>Delivered</dt><dd>{drawer.deliveredAt ? formatShort(drawer.deliveredAt) : '—'}</dd>
          </dl>
        )}
        {drawer && drawerTab === 'message' && (
          <div className="smsa-msg-preview">
            <p>{drawer.message}</p>
            <div className="smsa-msg-meta">
              <span>{drawer.campaign}</span>
              <span>{timeAgo(drawer.sentAt)}</span>
            </div>
          </div>
        )}
        {drawer && drawerTab === 'timeline' && (
          <div className="adrawer-timeline">
            <div className="adrawer-tl-item">
              <div className="adrawer-tl-label">SMS sent</div>
              <div className="adrawer-tl-time">{formatShort(drawer.sentAt)}</div>
            </div>
            {drawer.deliveredAt && (
              <div className="adrawer-tl-item">
                <div className="adrawer-tl-label">Delivered</div>
                <div className="adrawer-tl-time">{formatShort(drawer.deliveredAt)}</div>
              </div>
            )}
            {drawer.clicked && (
              <div className="adrawer-tl-item">
                <div className="adrawer-tl-label">Link clicked</div>
                <div className="adrawer-tl-time">{formatShort(drawer.sentAt)}</div>
              </div>
            )}
            {drawer.replied && (
              <div className="adrawer-tl-item">
                <div className="adrawer-tl-label">Buyer replied</div>
                <div className="adrawer-tl-time">{formatShort(drawer.sentAt)}</div>
              </div>
            )}
            {drawer.failed && (
              <div className="adrawer-tl-item">
                <div className="adrawer-tl-label">Delivery failed</div>
                <div className="adrawer-tl-time">{formatShort(drawer.sentAt)}</div>
              </div>
            )}
          </div>
        )}
      </AdminDrawer>

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminSmsReport
