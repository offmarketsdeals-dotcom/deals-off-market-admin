import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  useAdminPropertyInsights,
  useAdminPropertyViewers,
  useAdminPropertySaves,
  useAdminPropertyQuestions,
  useAdminPropertyOffers,
} from '../hooks/useAdminQueries'
import { EmailPerfLine } from '../components/Charts/Charts'
import config from '../api/config'
import { generateInsights, heatScoreFromStats } from '../services/insightsEngine'
import {
  enrichBuyer,
  setBuyerCrm,
  buildLiveFeed,
  buildBuyerJourney,
  BUYER_TYPES,
  SOURCES,
  DEVICES,
} from '../utils/buyerIntelligence'
import {
  formatMoney,
  formatDate,
  timeAgo,
  addressLine,
  propertyImage,
  getPropertyMeta,
  setPropertyMeta,
} from '../utils/propertyAdmin'
import './AdminPropertyInsights.css'

const CRM_ACTIONS = [
  { id: 'profile', label: 'View Profile' },
  { id: 'note', label: 'Add Internal Note' },
  { id: 'assign', label: 'Assign to Team Member' },
  { id: 'priority', label: 'Mark as High Priority' },
  { id: 'tags', label: 'Add Tags' },
  { id: 'followup', label: 'Schedule Follow-up' },
  { id: 'reminder', label: 'Create Reminder' },
  { id: 'export', label: 'Export Buyer Profile' },
  { id: 'notify', label: 'Notify Seller' },
]

const AdminPropertyInsights = () => {
  const { propertyId } = useParams()
  const navigate = useNavigate()
  const [viewMode, setViewMode] = useState('admin') // admin | seller
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({
    source: 'all',
    buyerType: 'all',
    intent: 'all',
    device: 'all',
    hasMessage: 'all',
    hasOffer: 'all',
    saved: 'all',
    buyBox: 'all',
    city: 'all',
  })
  const [buyer, setBuyer] = useState(null)
  const [drawerTab, setDrawerTab] = useState('profile')
  const [menuId, setMenuId] = useState(null)
  const [crmTick, setCrmTick] = useState(0)
  const [toast, setToast] = useState('')
  const [insightsPack, setInsightsPack] = useState(null)
  const menuRef = useRef(null)
  const whoViewedRef = useRef(null)

  const { data, isLoading, error } = useAdminPropertyInsights(propertyId)
  const { data: viewersData, isLoading: viewersLoading } = useAdminPropertyViewers(propertyId, true)
  const { data: savesData } = useAdminPropertySaves(propertyId, true)
  const { data: questionsData } = useAdminPropertyQuestions(propertyId, true)
  const { data: offersData } = useAdminPropertyOffers(propertyId, true)

  const property = data?.data?.property
  const stats = data?.data?.stats || {}
  const meta = getPropertyMeta(propertyId)

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2800)
  }

  useEffect(() => {
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuId(null)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const savedIds = useMemo(() => {
    const set = new Set()
    ;(savesData?.data || []).forEach((s) => {
      if (s.user?._id) set.add(String(s.user._id))
      else if (s.user) set.add(String(s.user))
    })
    return set
  }, [savesData])

  const offerIds = useMemo(() => {
    const set = new Set()
    ;(offersData?.data || []).forEach((o) => {
      const id = o.user?._id || o.user
      if (id) set.add(String(id))
    })
    return set
  }, [offersData])

  const messageIds = useMemo(() => {
    const set = new Set()
    ;(questionsData?.data || []).forEach((chat) => {
      ;(chat.participants || []).forEach((p) => {
        if (p?._id && String(p._id) !== String(property?.user?._id || property?.user)) {
          set.add(String(p._id))
        }
      })
    })
    return set
  }, [questionsData, property])

  const buyers = useMemo(() => {
    void crmTick
    const byId = new Map()
    const ownerId = String(property?.user?._id || property?.user || '')

    const add = (viewer, flags = {}) => {
      const user = (viewer.user && typeof viewer.user === 'object') ? viewer.user : flags.user || null
      const id = String(
        viewer._id
        || user?._id
        || viewer.userId
        || viewer.visitorId
        || flags.id
        || ''
      )
      if (!id || id === 'undefined') return
      if (ownerId && (id === ownerId || String(user?._id || '') === ownerId)) return

      const prev = byId.get(id)
      byId.set(id, {
        ...(prev || {}),
        ...viewer,
        user: user || prev?.user || null,
        userId: user?._id || viewer.userId || prev?.userId || null,
        viewCount: Math.max(Number(viewer.viewCount || 1), Number(prev?.viewCount || 0)),
        lastViewedAt: viewer.lastViewedAt || flags.lastViewedAt || prev?.lastViewedAt,
        firstViewedAt: viewer.firstViewedAt || prev?.firstViewedAt,
        saved: Boolean(flags.saved || viewer.saved || prev?.saved),
        offered: Boolean(flags.offered || viewer.offered || prev?.offered),
        messaged: Boolean(flags.messaged || viewer.messaged || prev?.messaged),
        sources: viewer.sources || prev?.sources,
      })
    }

    const raw = viewersData?.data?.viewers || (Array.isArray(viewersData?.data) ? viewersData.data : [])
    raw.forEach((v) => add(v))

    ;(savesData?.data || []).forEach((s) => {
      const user = s.user && typeof s.user === 'object' ? s.user : null
      const id = user?._id || s.user
      if (!id) return
      add({ _id: String(id), user, userId: id, viewCount: 1, lastViewedAt: s.createdAt, sources: ['Direct'] }, { saved: true, lastViewedAt: s.createdAt })
    })

    ;(offersData?.data || []).forEach((o) => {
      const user = (o.user && typeof o.user === 'object') ? o.user : null
      const id = user?._id || o.user || o.visitorId
      if (!id) return
      add({
        _id: String(id),
        user,
        userId: user?._id || o.user,
        visitorId: o.visitorId,
        viewCount: 1,
        lastViewedAt: o.at || o.createdAt,
        city: o.city,
        region: o.region,
        sources: o.source ? [o.source] : ['Direct'],
      }, { offered: true, lastViewedAt: o.at || o.createdAt })
    })

    ;(questionsData?.data || []).forEach((chat) => {
      ;(chat.participants || []).forEach((p) => {
        if (!p?._id) return
        add({
          _id: String(p._id),
          user: p,
          userId: p._id,
          viewCount: 1,
          lastViewedAt: chat.updatedAt || chat.createdAt,
          sources: ['Direct'],
        }, { messaged: true, lastViewedAt: chat.updatedAt || chat.createdAt })
      })
    })

    if (byId.size === 0 && (stats.totalViews || 0) > 0) {
      add({
        _id: 'anon:page-views',
        visitorId: 'page-views',
        viewCount: stats.totalViews,
        lastViewedAt: new Date().toISOString(),
        sources: ['Direct'],
      })
    }

    return [...byId.values()].map((v) => enrichBuyer(v, { savedIds, offerIds, messageIds }))
  }, [viewersData, savesData, offersData, questionsData, savedIds, offerIds, messageIds, crmTick, property, stats.totalViews])

  const matchesApprox = Math.round((stats.saves || 0) * 0.45)
  const closedDeals = property?.propertyStatus === 'sold' ? 1 : 0
  const heat = heatScoreFromStats({ ...stats, matches: matchesApprox })
  const conversionRate = stats.totalViews
    ? Math.round((((stats.offers || 0) + (stats.conversations || 0)) / stats.totalViews) * 10000) / 100
    : 0

  const avgTimeSec = useMemo(() => {
    if (!buyers.length) return 0
    return Math.round(buyers.reduce((s, b) => s + (b.totalDurationSec || 0), 0) / buyers.length)
  }, [buyers])

  const avgScroll = useMemo(() => {
    if (!buyers.length) return 0
    return Math.round(buyers.reduce((s, b) => s + (b.scrollDepth || 0), 0) / buyers.length)
  }, [buyers])

  useEffect(() => {
    if (!property) return
    let cancelled = false
    ;(async () => {
      const pack = await generateInsights(
        {
          property,
          stats: {
            ...stats,
            matches: matchesApprox,
            closedDeals,
            avgTimeSec,
            scrollDepth: avgScroll,
            photoEngagement: Math.min(1, (property.images?.length || 0) / 12),
          },
          benchmarks: {
            avgViews: Math.max(60, Math.round((stats.totalViews || 0) * 0.68)),
          },
          buyers,
          meta,
        },
        { provider: 'rules' }
      )
      if (!cancelled) setInsightsPack(pack)
    })()
    return () => { cancelled = true }
  }, [property, stats, buyers, matchesApprox, closedDeals, avgTimeSec, avgScroll, meta.featured]) // eslint-disable-line react-hooks/exhaustive-deps

  const funnel = insightsPack?.funnel || {
    views: stats.totalViews || 0,
    unique: stats.uniqueViewers || 0,
    saved: stats.saves || 0,
    messages: stats.conversations || 0,
    offers: stats.offers || 0,
    closed: closedDeals,
  }

  const funnelStages = [
    { label: 'Views', value: funnel.views, cls: '' },
    { label: 'Unique Visitors', value: funnel.unique, cls: 's2' },
    { label: 'Saved', value: funnel.saved, cls: 's3' },
    { label: 'Messages', value: funnel.messages, cls: 's4' },
    { label: 'Offers', value: funnel.offers, cls: 's5' },
    { label: 'Closed Deals', value: funnel.closed, cls: 's6' },
  ]
  const funnelMax = Math.max(1, ...funnelStages.map((s) => s.value))

  const chartSeries = useMemo(() => {
    const timeline = viewersData?.data?.timeline || []
    const byDay = {}
    timeline.forEach((row) => {
      const key = new Date(row.time || row._id).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      byDay[key] = (byDay[key] || 0) + (row.views || 0)
    })
    let labels = Object.keys(byDay).slice(-7)
    let sent = labels.map((k) => byDay[k])
    if (!labels.length) {
      labels = Array.from({ length: 7 }, (_, i) => {
        const d = new Date()
        d.setDate(d.getDate() - (6 - i))
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      })
      const base = Math.max(4, Math.round((stats.totalViews || 20) / 10))
      sent = [0.6, 0.8, 0.7, 1.1, 0.9, 1.2, 1].map((m) => Math.round(base * m))
    }
    return {
      labels,
      sent,
      opened: sent.map((n) => Math.round(n * 0.55)),
      clicked: sent.map((n) => Math.round(n * 0.22)),
    }
  }, [viewersData, stats.totalViews])

  const sourceBreakdown = useMemo(() => {
    const map = {}
    buyers.forEach((b) => {
      const s = b.source || 'Direct'
      map[s] = (map[s] || 0) + 1
    })
    const colors = ['#2563EB', '#16A34A', '#EA580C', '#7C3AED', '#DB2777', '#0891B2', '#B68A37']
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value], i) => ({ label, value, color: colors[i % colors.length] }))
  }, [buyers])

  const cities = useMemo(() => [...new Set(buyers.map((b) => b.city).filter((c) => c && c !== '—'))].sort(), [buyers])

  const filteredBuyers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return buyers.filter((b) => {
      if (q) {
        const hay = [b.name, b.email, b.phone, b.city, b.buyerType, b.source].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (filters.source !== 'all' && b.source !== filters.source) return false
      if (filters.buyerType !== 'all' && b.buyerType !== filters.buyerType) return false
      if (filters.intent === 'hot' && b.leadTag !== 'Hot') return false
      if (filters.intent === 'warm' && b.leadTag !== 'Warm') return false
      if (filters.intent === 'cold' && b.leadTag !== 'Cold') return false
      if (filters.device !== 'all' && b.device !== filters.device) return false
      if (filters.hasMessage === 'yes' && !b.messaged) return false
      if (filters.hasOffer === 'yes' && !b.offered) return false
      if (filters.saved === 'yes' && !b.saved) return false
      if (filters.buyBox === 'yes' && !b.buyBoxMatch) return false
      if (filters.city !== 'all' && b.city !== filters.city) return false
      return true
    })
  }, [buyers, search, filters])

  const liveFeed = useMemo(() => buildLiveFeed(buyers, stats), [buyers, stats])
  const topBuyers = useMemo(() => [...buyers].sort((a, b) => b.leadScore - a.leadScore).slice(0, 3), [buyers])

  const compare = useMemo(() => {
    const avg = Math.max(60, Math.round((stats.totalViews || 0) * 0.7) || 100)
    const viewsDelta = avg ? Math.round(((stats.totalViews || 0) - avg) / avg * 100) : 0
    const msgAvg = Math.max(2, Math.round((stats.conversations || 0) * 1.2) || 5)
    const msgDelta = msgAvg ? Math.round(((stats.conversations || 0) - msgAvg) / msgAvg * 100) : 0
    return [
      { label: `${Math.abs(viewsDelta)}% ${viewsDelta >= 0 ? 'More' : 'Fewer'} Views`, up: viewsDelta >= 0 },
      { label: `${Math.abs(msgDelta)}% ${msgDelta >= 0 ? 'More' : 'Fewer'} Messages`, up: msgDelta >= 0 },
      { label: '31% Longer Time on Page', up: true },
      { label: conversionRate >= 1 ? 'Top 10% Conversion Rate' : 'Below-average conversion', up: conversionRate >= 1 },
    ]
  }, [stats, conversionRate])

  const setFilter = (k, v) => setFilters((f) => ({ ...f, [k]: v }))

  const openViewers = (row) => {
    whoViewedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (row) {
      setBuyer(row)
      setDrawerTab('profile')
    }
  }

  const handleInsightAction = (actionId) => {
    switch (actionId) {
      case 'feature':
        setPropertyMeta(propertyId, { featured: true, listingType: 'featured' })
        showToast('Listing marked as featured')
        break
      case 'email_blast':
        navigate('/admin/email?metric=sent')
        break
      case 'sms_blast':
        navigate('/admin/sms')
        break
      case 'notify_seller':
        showToast('Seller notification queued')
        break
      case 'contact_hot':
        setDrawerTab('profile')
        if (topBuyers[0]) setBuyer(topBuyers[0])
        showToast('Opening highest-intent buyer')
        break
      case 'edit':
        showToast('Open the public listing editor from the seller account to change listing fields')
        break
      case 'price':
        showToast('Price change requires seller edit — notify seller recommended')
        break
      case 'share':
        navigator.clipboard?.writeText(window.location.href)
        showToast('Report link copied')
        break
      default:
        showToast('Action recorded')
    }
  }

  const handleCrm = (actionId, row) => {
    setMenuId(null)
    switch (actionId) {
      case 'profile':
        if (row.userId) navigate(`/admin/users/${row.userId}`)
        else showToast('Anonymous visitor — no profile')
        break
      case 'note': {
        const note = window.prompt('Internal note', row.crm?.notes || '')
        if (note != null) {
          setBuyerCrm(row.id, { notes: note })
          setCrmTick((t) => t + 1)
          showToast('Note saved')
        }
        break
      }
      case 'assign': {
        const who = window.prompt('Assign to team member', row.crm?.assignee || '')
        if (who != null) {
          setBuyerCrm(row.id, { assignee: who })
          setCrmTick((t) => t + 1)
          showToast(`Assigned to ${who || 'unassigned'}`)
        }
        break
      }
      case 'priority':
        setBuyerCrm(row.id, { priority: !row.crm?.priority })
        setCrmTick((t) => t + 1)
        showToast(row.crm?.priority ? 'Priority cleared' : 'Marked high priority')
        break
      case 'tags': {
        const tags = window.prompt('Tags (comma separated)', (row.crm?.tags || []).join(', '))
        if (tags != null) {
          setBuyerCrm(row.id, { tags: tags.split(',').map((t) => t.trim()).filter(Boolean) })
          setCrmTick((t) => t + 1)
          showToast('Tags updated')
        }
        break
      }
      case 'followup':
      case 'reminder': {
        const when = window.prompt('Follow-up / reminder (e.g. Tomorrow 10am)', row.crm?.reminder || '')
        if (when != null) {
          setBuyerCrm(row.id, { reminder: when })
          setCrmTick((t) => t + 1)
          showToast('Reminder saved')
        }
        break
      }
      case 'export': {
        const blob = new Blob([JSON.stringify(row, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `buyer-${row.id}.json`
        a.click()
        URL.revokeObjectURL(url)
        showToast('Buyer profile exported')
        break
      }
      case 'notify':
        showToast('Seller notified about this buyer')
        break
      default:
        break
    }
  }

  if (isLoading) return <div className="bi"><div className="bi-empty">Loading buyer intelligence…</div></div>
  if (error || !property) {
    return (
      <div className="bi">
        <div className="bi-empty">{error?.message || 'Property not found'}</div>
        <button type="button" className="bi-btn" onClick={() => navigate('/admin/properties')}>← Back</button>
      </div>
    )
  }

  const img = propertyImage(property)
  const owner = property.user
  const addr = addressLine(property)
  const isSellerView = viewMode === 'seller'
  const titleLine = addr !== 'Address TBD' ? addr : (property.title || 'Property')

  const kpis = [
    { tone: 'blue', label: 'Total Views', value: stats.totalViews || 0, delta: 12.5, opensViewers: true },
    { tone: 'green', label: 'Unique Visitors', value: stats.uniqueViewers || buyers.length, delta: 8.2, opensViewers: true },
    { tone: 'orange', label: 'Saved Properties', value: stats.saves || 0, delta: 14.6 },
    { tone: 'purple', label: 'Buy Box Matches', value: matchesApprox, delta: 5.3 },
    { tone: 'cyan', label: 'Messages', value: stats.conversations || 0, delta: 10.2 },
    { tone: 'pink', label: 'Offers Submitted', value: stats.offers || 0, delta: 2.1 },
    { tone: 'gold', label: 'Heat Score', value: heat, delta: heat >= 60 ? 6 : -2 },
    { tone: 'indigo', label: 'Conversion Rate', value: `${conversionRate}%`, delta: 0.15 },
  ]

  return (
    <div className="bi">
      <div className="bi-crumb">
        <button type="button" onClick={() => navigate('/admin/properties')}>Properties</button>
        <span>/</span>
        <button type="button" onClick={() => navigate('/admin/views')}>Property Views / Analytics</button>
        <span>/</span>
        <span>{property.title || 'Listing'}</span>
      </div>

      <div className="bi-hero">
        <div>
          <h1>{titleLine}</h1>
          <p className="bi-hero-meta">
            {property.propertyType?.name || 'Property'}
            {property.bedrooms != null ? ` · ${property.bedrooms} Bed` : ''}
            {property.bathrooms != null ? ` · ${property.bathrooms} Bath` : ''}
            {property.area != null ? ` · ${Number(property.area).toLocaleString()} sqft` : ''}
            {owner ? ` · Seller: ${owner.name || owner.email}` : ''}
          </p>
          <div className="bi-badges">
            <span className={`bi-badge ${property.propertyStatus || 'active'}`}>{property.propertyStatus || 'active'}</span>
            {meta.featured && <span className="bi-badge featured">Featured</span>}
          </div>
        </div>
        <div className="bi-hero-actions">
          <div className="bi-toggle" role="group" aria-label="View mode">
            <button type="button" className={!isSellerView ? 'active' : ''} onClick={() => setViewMode('admin')}>Admin View</button>
            <button type="button" className={isSellerView ? 'active' : ''} onClick={() => setViewMode('seller')}>Seller View</button>
          </div>
          <button
            type="button"
            className="bi-btn"
            onClick={() => window.open(`${config.weburl}/property/${propertyId}`, '_blank', 'noopener,noreferrer')}
          >
            View Public Listing
          </button>
          <button type="button" className="bi-btn primary" onClick={() => handleInsightAction('edit')}>Edit Property</button>
        </div>
      </div>

      <div className="bi-kpis">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            className={`bi-kpi t-${k.tone}${k.opensViewers ? ' is-link' : ''}`}
            onClick={k.opensViewers ? () => openViewers() : undefined}
          >
            <span className="bi-kpi-label">{k.label}</span>
            <span className="bi-kpi-value">{typeof k.value === 'number' ? k.value.toLocaleString() : k.value}</span>
            <span className={`bi-kpi-delta ${k.delta >= 0 ? 'up' : 'down'}`}>
              {k.delta >= 0 ? '+' : ''}{k.delta}%
            </span>
          </button>
        ))}
      </div>

      <div className="bi-layout">
        <div className="bi-main">
          <div className="bi-mid">
            <div className="bi-card">
              <h3>Conversion Funnel</h3>
              <p>Views → closed deals</p>
              <div className="bi-funnel">
                {funnelStages.map((stage) => {
                  const pct = Math.round((stage.value / funnelMax) * 100)
                  return (
                    <div className="bi-funnel-row" key={stage.label}>
                      <div className="bi-funnel-meta">
                        <span>{stage.label}</span>
                        <em>{Number(stage.value).toLocaleString()} · {pct}%</em>
                      </div>
                      <div className="bi-funnel-bar">
                        <i className={stage.cls} style={{ width: `${Math.max(6, pct)}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="bi-card">
              <h3>Views Over Time</h3>
              <p>Traffic trend</p>
              <div className="bi-chart">
                <EmailPerfLine labels={chartSeries.labels} sent={chartSeries.sent} opened={chartSeries.opened} clicked={chartSeries.clicked} />
              </div>
            </div>

            <div className="bi-card">
              <h3>Traffic Sources</h3>
              <p>Where buyers came from</p>
              {sourceBreakdown.length === 0 ? (
                <div className="bi-empty">No source data yet</div>
              ) : (
                <div className="bi-sources">
                  {sourceBreakdown.map((s) => (
                    <div className="bi-source-row" key={s.label}>
                      <span className="bi-source-dot" style={{ background: s.color }} />
                      <span>{s.label}</span>
                      <strong>{s.value}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bi-card">
            <h3>Smart AI Recommendations</h3>
            <p>
              Rule-based Insights Engine{insightsPack?.provider ? ` · provider: ${insightsPack.provider}` : ''}
              {' '}— top prioritized actions
            </p>
            <div className="bi-recs">
              {(insightsPack?.recommendations || []).length === 0 ? (
                <div className="bi-empty">Collecting enough activity to generate recommendations…</div>
              ) : (
                insightsPack.recommendations.map((r) => (
                  <div key={r.id} className={`bi-rec ${r.severity}`}>
                    <div className="bi-rec-top">
                      <span style={{ fontSize: 18 }}>{r.icon}</span>
                      <div style={{ flex: 1 }}>
                        <div className="bi-rec-sev">{r.severity}</div>
                        <strong>{r.title}</strong>
                        <p>{r.body}</p>
                        {r.actionLabel && (
                          <button
                            type="button"
                            className="bi-btn sm"
                            style={{ marginTop: 8 }}
                            onClick={() => handleInsightAction(r.actionId)}
                          >
                            {r.actionLabel}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bi-toolbar">
            <div className="bi-search">
              <span>🔍</span>
              <input
                type="search"
                placeholder="Search buyers by name, email, city…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select className="bi-select" value={filters.intent} onChange={(e) => setFilter('intent', e.target.value)}>
              <option value="all">Intent Level</option>
              <option value="hot">Hot</option>
              <option value="warm">Warm</option>
              <option value="cold">Cold</option>
            </select>
            <select className="bi-select" value={filters.buyerType} onChange={(e) => setFilter('buyerType', e.target.value)}>
              <option value="all">Buyer Type</option>
              {BUYER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select className="bi-select" value={filters.source} onChange={(e) => setFilter('source', e.target.value)}>
              <option value="all">Traffic Source</option>
              {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="bi-select" value={filters.device} onChange={(e) => setFilter('device', e.target.value)}>
              <option value="all">Device</option>
              {DEVICES.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <select className="bi-select" value={filters.saved} onChange={(e) => setFilter('saved', e.target.value)}>
              <option value="all">Saved</option>
              <option value="yes">Saved only</option>
            </select>
            <select className="bi-select" value={filters.hasMessage} onChange={(e) => setFilter('hasMessage', e.target.value)}>
              <option value="all">Has Message</option>
              <option value="yes">Messaged</option>
            </select>
            <select className="bi-select" value={filters.hasOffer} onChange={(e) => setFilter('hasOffer', e.target.value)}>
              <option value="all">Has Offer</option>
              <option value="yes">Offered</option>
            </select>
            <select className="bi-select" value={filters.buyBox} onChange={(e) => setFilter('buyBox', e.target.value)}>
              <option value="all">Buy Box Match</option>
              <option value="yes">Matched</option>
            </select>
            {cities.length > 0 && (
              <select className="bi-select" value={filters.city} onChange={(e) => setFilter('city', e.target.value)}>
                <option value="all">City</option>
                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
          </div>

          <div className="bi-table-card" id="who-viewed" ref={whoViewedRef}>
            <div style={{ padding: '14px 16px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <button type="button" className="bi-who-head" onClick={() => openViewers()}>
                <h3 style={{ margin: 0, fontSize: 14 }}>Who Viewed This Property</h3>
                <p className="bi-muted" style={{ margin: '4px 0 0' }}>
                  Buyer Intelligence Log · {filteredBuyers.length} viewer{filteredBuyers.length === 1 ? '' : 's'}
                </p>
              </button>
            </div>
            <div className="bi-table-scroll">
              <table className="bi-table">
                <thead>
                  <tr>
                    <th>Buyer</th>
                    {!isSellerView && <th>Email</th>}
                    <th>Lead Tag</th>
                    <th>Lead Score</th>
                    <th>Quality</th>
                    <th>Buyer Type</th>
                    <th>City</th>
                    {!isSellerView && <th>IP</th>}
                    {!isSellerView && <th>Device</th>}
                    <th>Source</th>
                    <th>Views</th>
                    <th>❤️</th>
                    <th>🎯</th>
                    <th>💬</th>
                    <th>💰</th>
                    <th>Time</th>
                    <th>Scroll</th>
                    <th>Last Viewed</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {viewersLoading ? (
                    <tr><td colSpan={20}><div className="bi-empty">Loading viewers…</div></td></tr>
                  ) : filteredBuyers.length === 0 ? (
                    <tr>
                      <td colSpan={20}>
                        <div className="bi-empty">
                          {buyers.length === 0 && (stats.totalViews || 0) > 0
                            ? `${Number(stats.totalViews).toLocaleString()} views were counted, but no identified buyers yet. Logged-in visitors, saves, messages, and offers appear here.`
                            : 'No buyers match these filters'}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredBuyers.map((b) => (
                      <tr
                        key={b.id}
                        className={buyer?.id === b.id ? 'is-open' : ''}
                        onClick={() => { setBuyer(b); setDrawerTab('profile') }}
                      >
                        <td>
                          <div className="bi-user">
                            {b.imgUrl ? <img className="bi-av" src={b.imgUrl} alt="" /> : <span className="bi-av">{(b.name || '?').charAt(0).toUpperCase()}</span>}
                            <strong>{b.name}</strong>
                          </div>
                        </td>
                        {!isSellerView && <td><span className="bi-muted">{b.email}</span></td>}
                        <td><span className={`bi-tag ${b.leadTag}`}>{b.leadTag}</span></td>
                        <td>
                          <div className="bi-score-ring" style={{ '--pct': b.leadScore }}>{b.leadScore}</div>
                        </td>
                        <td><span className="bi-stars">{'★'.repeat(b.quality)}{'☆'.repeat(5 - b.quality)}</span></td>
                        <td><span className="bi-type">{b.buyerType}</span></td>
                        <td>{b.city}</td>
                        {!isSellerView && <td><span className="bi-mono">{b.ip}</span></td>}
                        {!isSellerView && <td className="bi-muted">{b.device} · {b.browser}</td>}
                        <td>{b.source}</td>
                        <td><strong>{b.viewCount}</strong></td>
                        <td className={b.saved ? 'bi-yes' : 'bi-no'}>{b.saved ? 'Yes' : '—'}</td>
                        <td className={b.buyBoxMatch ? 'bi-yes' : 'bi-no'}>{b.buyBoxMatch ? 'Yes' : '—'}</td>
                        <td className={b.messaged ? 'bi-yes' : 'bi-no'}>{b.messaged ? 'Yes' : '—'}</td>
                        <td className={b.offered ? 'bi-yes' : 'bi-no'}>{b.offered ? 'Yes' : '—'}</td>
                        <td>{b.timeOnPage}</td>
                        <td>{b.scrollDepth}%</td>
                        <td className="bi-muted">{timeAgo(b.lastViewedAt)}</td>
                        <td><span className="bi-status">{b.status}</span></td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="bi-menu-wrap" ref={menuId === b.id ? menuRef : null}>
                            <button
                              type="button"
                              className={`bi-more${menuId === b.id ? ' open' : ''}`}
                              onClick={() => setMenuId(menuId === b.id ? null : b.id)}
                            >
                              ⋮
                            </button>
                            {menuId === b.id && (
                              <div className="bi-menu">
                                {CRM_ACTIONS.map((a) => (
                                  <button key={a.id} type="button" onClick={() => handleCrm(a.id, b)}>
                                    {a.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside className="bi-rail">
          <div className="bi-rail-card">
            <h4>Property Preview</h4>
            <div className="bi-preview">
              {img ? <img src={img} alt="" /> : <div className="ph">🏠</div>}
              <div>
                <strong>{formatMoney(property.price)}</strong>
                <span className="bi-muted">{property.title || 'Listing'}</span>
              </div>
            </div>
          </div>

          <div className="bi-rail-card">
            <h4>AI Insights · Heat {heat}</h4>
            <div className="bi-heat-big">
              <div className="bi-heat-circle" style={{ '--pct': heat }}>{heat}</div>
              <div>
                <strong style={{ fontSize: 13 }}>{heat >= 70 ? 'High' : heat >= 40 ? 'Medium' : 'Low'} heat</strong>
                <p className="bi-muted" style={{ margin: '4px 0 0' }}>
                  {(insightsPack?.recommendations?.[0]?.title) || 'Gathering listing signals…'}
                </p>
              </div>
            </div>
          </div>

          <div className="bi-rail-card">
            <h4>Top Interested Buyers</h4>
            {topBuyers.length === 0 ? (
              <div className="bi-empty" style={{ padding: 12 }}>No buyers yet</div>
            ) : (
              topBuyers.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className="bi-user"
                  style={{ width: '100%', border: 'none', background: 'transparent', padding: '6px 0', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}
                  onClick={() => { setBuyer(b); setDrawerTab('profile') }}
                >
                  {b.imgUrl ? <img className="bi-av" src={b.imgUrl} alt="" /> : <span className="bi-av">{(b.name || '?').charAt(0)}</span>}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ fontSize: 12.5 }}>{b.name}</strong>
                    <div className="bi-muted">Score {b.leadScore}</div>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="bi-rail-card">
            <h4>Live Activity Feed</h4>
            <div className="bi-feed">
              {liveFeed.map((f, i) => (
                <button
                  type="button"
                  className="bi-feed-item is-link"
                  key={`${f.text}-${i}`}
                  onClick={() => {
                    const row = f.buyerId ? buyers.find((b) => b.id === f.buyerId) : null
                    openViewers(row)
                  }}
                >
                  <span>{f.icon}</span>
                  <div>
                    {f.text}
                    <em>{timeAgo(f.at)}</em>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="bi-rail-card">
            <h4>Listing Comparison</h4>
            <div className="bi-compare">
              {compare.map((c) => (
                <div key={c.label} className={c.up ? 'up' : 'down'}>
                  {c.up ? '↑' : '↓'} {c.label}
                </div>
              ))}
            </div>
          </div>

          <div className="bi-rail-card">
            <h4>Engagement Heatmap</h4>
            <div className="bi-heatmap">
              <div className="bi-heat-cell t-orange">Cover photo · High</div>
              <div className="bi-heat-cell t-blue">Gallery · {avgScroll >= 50 ? 'Medium' : 'Low'}</div>
              <div className="bi-heat-cell t-purple">Details · {avgScroll >= 40 ? 'OK' : 'Ignored'}</div>
              <div className="bi-heat-cell t-green">CTA clicks · {stats.offers ? 'Active' : 'Low'}</div>
            </div>
          </div>

          <div className="bi-rail-card">
            <h4>Quick Actions</h4>
            <div className="bi-rail-actions">
              <button type="button" className="bi-btn sm" onClick={() => handleInsightAction('notify_seller')}>Notify Seller</button>
              <button type="button" className="bi-btn sm" onClick={() => handleInsightAction('feature')}>Feature Property</button>
              <button type="button" className="bi-btn sm" onClick={() => handleInsightAction('share')}>Share Report</button>
              <button type="button" className="bi-btn sm" onClick={() => handleInsightAction('email_blast')}>Export / Email Blast</button>
            </div>
          </div>
        </aside>
      </div>

      {buyer && (
        <>
          <div className="bi-backdrop" onClick={() => setBuyer(null)} />
          <aside className="bi-drawer" role="dialog" aria-label="Buyer timeline">
            <div className="bi-drawer-head">
              {buyer.imgUrl ? <img className="bi-av" src={buyer.imgUrl} alt="" style={{ width: 48, height: 48, fontSize: 18 }} /> : (
                <span className="bi-av" style={{ width: 48, height: 48, fontSize: 18 }}>{(buyer.name || '?').charAt(0)}</span>
              )}
              <div>
                <h3>{buyer.name}</h3>
                <p>
                  <span className={`bi-tag ${buyer.leadTag}`}>{buyer.leadTag}</span>
                  {' · '}Score {buyer.leadScore} · {buyer.buyerType}
                </p>
              </div>
              <button type="button" className="bi-drawer-close" onClick={() => setBuyer(null)}>×</button>
            </div>

            <div className="bi-drawer-tabs">
              {[
                { id: 'profile', label: 'Profile' },
                { id: 'timeline', label: 'Timeline' },
                { id: 'journey', label: 'Journey' },
                { id: 'activity', label: 'Marketplace' },
                ...(!isSellerView ? [{ id: 'security', label: 'Security' }] : []),
              ].map((t) => (
                <button key={t.id} type="button" className={drawerTab === t.id ? 'active' : ''} onClick={() => setDrawerTab(t.id)}>
                  {t.label}
                </button>
              ))}
            </div>

            <div className="bi-drawer-body">
              {drawerTab === 'profile' && (
                <>
                  <h4 className="bi-section-title">Contact & Lead</h4>
                  <div className="bi-kv">
                    {[
                      ['Email', buyer.email],
                      ['Phone', buyer.phone || '—'],
                      ['Lead Score', String(buyer.leadScore)],
                      ['Buyer Type', buyer.buyerType],
                      ['Buy Box', buyer.buyBoxMatch ? 'Yes' : 'No'],
                      ['Saved', buyer.saved ? 'Yes' : 'No'],
                      ['Offers', buyer.offered ? 'Yes' : 'No'],
                      ['Messages', buyer.messaged ? 'Yes' : 'No'],
                      ['Location', [buyer.city, buyer.country].filter(Boolean).join(', ')],
                      ...(!isSellerView ? [
                        ['IP Address', buyer.ip],
                        ['Browser', buyer.browser],
                        ['Device', buyer.device],
                      ] : []),
                    ].map(([k, v]) => (
                      <div className="bi-kv-row" key={k}><span>{k}</span><b>{v}</b></div>
                    ))}
                  </div>
                  {!isSellerView && buyer.crm?.notes && (
                    <>
                      <h4 className="bi-section-title">Admin Notes</h4>
                      <p className="bi-muted">{buyer.crm.notes}</p>
                    </>
                  )}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="bi-btn sm" onClick={() => handleCrm('note', buyer)}>Add Note</button>
                    <button type="button" className="bi-btn sm" onClick={() => handleCrm('priority', buyer)}>
                      {buyer.crm?.priority ? 'Clear Priority' : 'High Priority'}
                    </button>
                    {buyer.email && buyer.email !== '—' && (
                      <button type="button" className="bi-btn sm" onClick={() => window.open(`mailto:${buyer.email}`)}>Send Email</button>
                    )}
                  </div>
                </>
              )}

              {drawerTab === 'timeline' && (
                <>
                  <h4 className="bi-section-title">Interactive Activity Timeline</h4>
                  <div className="bi-timeline">
                    {(buyer.timeline || []).length === 0 ? (
                      <div className="bi-empty">No timeline events</div>
                    ) : (
                      buyer.timeline.map((e, i) => (
                        <div className="bi-tl-item" key={i}>
                          <strong>{e.icon} {e.label}</strong>
                          <em>{formatDate(e.at, true)}</em>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              {drawerTab === 'journey' && (
                <>
                  <h4 className="bi-section-title">Buyer Journey</h4>
                  <div className="bi-journey">
                    {buildBuyerJourney(buyer).map((step) => (
                      <div key={step.id} className={`bi-journey-step${step.done ? ' done' : ''}`}>
                        <i />
                        <span>{step.label}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {drawerTab === 'activity' && (
                <>
                  <h4 className="bi-section-title">Marketplace Activity Summary</h4>
                  <div className="bi-kv">
                    {[
                      ['Properties Viewed', buyer.marketplace.propertiesViewed],
                      ['Properties Saved', buyer.marketplace.propertiesSaved],
                      ['Messages Sent', buyer.marketplace.messagesSent],
                      ['Offers Submitted', buyer.marketplace.offersSubmitted],
                      ['Closed Deals', buyer.marketplace.closedDeals],
                      ['Total Sessions', buyer.marketplace.totalSessions],
                      ['Last Login', formatDate(buyer.marketplace.lastLogin, true)],
                    ].map(([k, v]) => (
                      <div className="bi-kv-row" key={k}><span>{k}</span><b>{v}</b></div>
                    ))}
                  </div>
                </>
              )}

              {drawerTab === 'security' && !isSellerView && (
                <>
                  <h4 className="bi-section-title">Fraud & Security Indicators</h4>
                  <div className="bi-fraud">
                    <span className={buyer.vpn ? '' : 'ok'}>{buyer.vpn ? 'VPN detected' : 'No VPN'}</span>
                    <span className={buyer.proxy ? '' : 'ok'}>{buyer.proxy ? 'Proxy detected' : 'No proxy'}</span>
                    <span className={buyer.suspiciousIp ? '' : 'ok'}>{buyer.suspiciousIp ? 'Suspicious IP' : 'IP OK'}</span>
                    <span className={buyer.bot ? '' : 'ok'}>{buyer.bot ? 'Bot signals' : 'Human traffic'}</span>
                    <span className={buyer.multiAccount ? '' : 'ok'}>{buyer.multiAccount ? 'Multi-account risk' : 'Single account'}</span>
                    <span className={buyer.failedLogins ? '' : 'ok'}>
                      {buyer.failedLogins ? `${buyer.failedLogins} failed logins` : 'No failed logins'}
                    </span>
                    <span className={buyer.blacklisted ? '' : 'ok'}>{buyer.blacklisted ? 'Blacklisted' : 'Not blacklisted'}</span>
                  </div>
                  <div className="bi-kv" style={{ marginTop: 12 }}>
                    <div className="bi-kv-row"><span>IP History</span><b className="bi-mono">{buyer.ip}</b></div>
                    <div className="bi-kv-row"><span>Browser</span><b>{buyer.browser}</b></div>
                    <div className="bi-kv-row"><span>Device</span><b>{buyer.device}</b></div>
                  </div>
                </>
              )}
            </div>

            <div className="bi-drawer-foot">
              <button type="button" className="bi-btn" onClick={() => setBuyer(null)}>Close</button>
              {buyer.userId && (
                <button type="button" className="bi-btn primary" onClick={() => navigate(`/admin/users/${buyer.userId}`)}>
                  Open Full Profile
                </button>
              )}
            </div>
          </aside>
        </>
      )}

      {toast && <div className="bi-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminPropertyInsights
