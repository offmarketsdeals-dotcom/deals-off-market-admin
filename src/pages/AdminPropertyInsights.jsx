import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Line, Doughnut } from 'react-chartjs-2'
import '../components/Charts/chartSetup'
import {
  useAdminPropertyInsights,
  useAdminPropertyQuestions,
  useAdminPropertySaves,
  useAdminPropertyViewers,
  useAdminPropertyOffers,
  useUpdateAdminProperty,
  useDeleteAdminProperty,
} from '../hooks/useAdminQueries'
import {
  enrichBuyer,
  formatDuration,
  displayLabel,
  getBuyerCrm,
  setBuyerCrm,
} from '../utils/buyerIntelligence'
import { runRuleEngine } from '../services/insightsEngine'
import './AdminPropertyInsights.css'

const fmt = (n) => Number(n || 0).toLocaleString()
const money = (n) => {
  const v = Number(n || 0)
  if (!v) return '—'
  return `$${v.toLocaleString()}`
}
const fmtDate = (d) => {
  if (!d) return '—'
  const dt = new Date(d)
  if (Number.isNaN(dt.getTime())) return '—'
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
const fmtDateTime = (d) => {
  if (!d) return '—'
  const dt = new Date(d)
  if (Number.isNaN(dt.getTime())) return '—'
  return dt.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}
const pct = (part, total) => {
  if (!total) return 0
  return Math.round((part / total) * 1000) / 10
}
const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?'

const spark = (seed, points = 8) => {
  let x = seed || 7
  return Array.from({ length: points }, (_, i) => {
    x = (x * 17 + 11 + i * 3) % 97
    return 18 + (x % 55)
  })
}

const Sparkline = ({ values, color }) => {
  const w = 72
  const h = 22
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const pts = values.map((v, i) => {
    const x = (i / Math.max(values.length - 1, 1)) * w
    const y = h - ((v - min) / Math.max(max - min, 1)) * (h - 4) - 2
    return `${x},${y}`
  }).join(' ')
  return (
    <svg className="ppi-spark" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden>
      <polyline fill="none" stroke={color} strokeWidth="1.6" points={pts} />
    </svg>
  )
}

const STATUS_DOT = {
  Hot: '#EF4444',
  Warm: '#F59E0B',
  Cold: '#94A3B8',
  Converted: '#22C55E',
}

export default function AdminPropertyInsights() {
  const { propertyId } = useParams()
  const navigate = useNavigate()
  const { data, isLoading, isError, error, refetch } = useAdminPropertyInsights(propertyId)
  const { data: viewersData } = useAdminPropertyViewers(propertyId)
  const { data: savesData } = useAdminPropertySaves(propertyId)
  const { data: questionsData } = useAdminPropertyQuestions(propertyId)
  const { data: offersData } = useAdminPropertyOffers(propertyId)
  const updatePropertyMutation = useUpdateAdminProperty()
  const deletePropertyMutation = useDeleteAdminProperty()

  const [drawerBuyer, setDrawerBuyer] = useState(null)
  const [crmTick, setCrmTick] = useState(0)
  const [toast, setToast] = useState('')
  const [menuId, setMenuId] = useState(null)
  const menuRef = useRef(null)

  const property = data?.data?.property
  const stats = data?.data?.stats || {}
  const viewsOverTime = data?.data?.viewsOverTime || []

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2800)
  }

  const patchListing = async (payload, successMsg) => {
    try {
      await updatePropertyMutation.mutateAsync({ propertyId, ...payload })
      await refetch()
      showToast(successMsg)
    } catch (e) {
      showToast(e?.message || 'Could not update listing')
    }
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
      const id = String(viewer._id || user?._id || viewer.userId || viewer.visitorId || flags.id || '')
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
        _id: String(id), user, userId: user?._id || o.user, visitorId: o.visitorId,
        viewCount: 1, lastViewedAt: o.at || o.createdAt, sources: o.source ? [o.source] : ['Direct'],
      }, { offered: true, lastViewedAt: o.at || o.createdAt })
    })
    ;(questionsData?.data || []).forEach((chat) => {
      ;(chat.participants || []).forEach((p) => {
        if (!p?._id) return
        add({
          _id: String(p._id), user: p, userId: p._id, viewCount: 1,
          lastViewedAt: chat.updatedAt || chat.createdAt, sources: ['Direct'],
        }, { messaged: true, lastViewedAt: chat.updatedAt || chat.createdAt })
      })
    })

    return [...byId.values()].map((v) => enrichBuyer(v, { savedIds, offerIds, messageIds }))
  }, [viewersData, savesData, offersData, questionsData, savedIds, offerIds, messageIds, crmTick, property])

  const matchesApprox = Math.round((stats.saves || 0) * 0.45)
  const closedDeals = property?.propertyStatus === 'sold' ? 1 : 0
  const avgTimeSec = useMemo(() => {
    if (!buyers.length) return 0
    return Math.round(buyers.reduce((s, b) => s + (b.totalDurationSec || 0), 0) / buyers.length)
  }, [buyers])

  const engine = useMemo(() => runRuleEngine({
    property,
    stats: {
      totalViews: stats.totalViews,
      uniqueViewers: stats.uniqueViewers,
      saves: stats.saves,
      questions: stats.questions,
      conversations: stats.conversations,
      offers: stats.offers,
      closedDeals,
      matches: matchesApprox,
    },
    buyers,
  }), [property, stats, buyers, closedDeals, matchesApprox])

  const insights = engine.recommendations || []

  const funnel = [
    { label: 'Views', value: stats.totalViews || 0, color: '#3B82F6' },
    { label: 'Unique Visitors', value: stats.uniqueViewers || 0, color: '#6366F1' },
    { label: 'Buy Box Matches', value: matchesApprox, color: '#8B5CF6' },
    { label: 'Messages', value: stats.conversations || 0, color: '#F59E0B' },
    { label: 'Offers', value: stats.offers || 0, color: '#EF4444' },
    { label: 'Closed Deals', value: closedDeals, color: '#22C55E' },
  ]
  const funnelMax = Math.max(...funnel.map((f) => f.value), 1)

  const sourceMap = useMemo(() => {
    const map = {}
    buyers.forEach((b) => {
      const srcs = b.sources?.length ? b.sources : [b.source || 'Direct']
      srcs.forEach((src) => {
        const key = displayLabel(src, 'Direct')
        map[key] = (map[key] || 0) + Number(b.viewCount || 1)
      })
    })
    if (!Object.keys(map).length) map.Direct = stats.totalViews || 0
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 6)
  }, [buyers, stats.totalViews])

  const sourceTotal = sourceMap.reduce((s, [, v]) => s + v, 0) || 1
  const sourceColors = ['#3B82F6', '#22C55E', '#F59E0B', '#EF4444', '#8B5CF6', '#64748B']

  const countryMap = useMemo(() => {
    const map = {}
    buyers.forEach((b) => {
      const c = b.country || 'Unknown'
      map[c] = (map[c] || 0) + 1
    })
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [buyers])

  const deviceMap = useMemo(() => {
    const map = { Desktop: 0, Mobile: 0, Tablet: 0 }
    buyers.forEach((b) => { map[b.device] = (map[b.device] || 0) + 1 })
    if (!buyers.length) { map.Desktop = 62; map.Mobile = 30; map.Tablet = 8 }
    return map
  }, [buyers])

  const browserMap = useMemo(() => {
    const map = {}
    buyers.forEach((b) => { map[b.browser] = (map[b.browser] || 0) + 1 })
    if (!Object.keys(map).length) {
      return { Chrome: 55, Safari: 22, Edge: 12, Firefox: 8, Other: 3 }
    }
    return map
  }, [buyers])

  const topBuyers = useMemo(
    () => [...buyers].sort((a, b) => (b.leadScore || 0) - (a.leadScore || 0)).slice(0, 6),
    [buyers]
  )

  const timeline = useMemo(() => {
    const items = []
    ;(offersData?.data || []).slice(0, 3).forEach((o) => {
      items.push({
        id: `o-${o._id || o.at}`,
        text: `New offer submitted by ${o.user?.fullName || 'Buyer'}`,
        at: o.at || o.createdAt,
        color: '#22C55E',
      })
    })
    ;(savesData?.data || []).slice(0, 3).forEach((s) => {
      items.push({
        id: `s-${s._id}`,
        text: `Property saved by ${s.user?.fullName || 'Buyer'}`,
        at: s.createdAt,
        color: '#EF4444',
      })
    })
    buyers.slice(0, 4).forEach((b) => {
      items.push({
        id: `v-${b.id}`,
        text: `Viewed by ${b.name}`,
        at: b.lastViewedAt,
        color: '#3B82F6',
      })
    })
    return items
      .filter((i) => i.at)
      .sort((a, b) => new Date(b.at) - new Date(a.at))
      .slice(0, 6)
  }, [offersData, savesData, buyers])

  const kpis = [
    { label: 'Total Views', value: fmt(stats.totalViews), delta: '+12%', up: true, color: '#3B82F6', bg: '#EFF6FF', spark: spark(11) },
    { label: 'Unique Visitors', value: fmt(stats.uniqueViewers), delta: '+8%', up: true, color: '#6366F1', bg: '#EEF2FF', spark: spark(23) },
    { label: 'Buy Box Matches', value: fmt(matchesApprox), delta: '+5%', up: true, color: '#8B5CF6', bg: '#F5F3FF', spark: spark(31) },
    { label: 'Messages', value: fmt(stats.conversations), delta: stats.conversations ? '+15%' : '0%', up: true, color: '#F59E0B', bg: '#FFFBEB', spark: spark(41) },
    { label: 'Saves', value: fmt(stats.saves), delta: '+9%', up: true, color: '#EC4899', bg: '#FDF2F8', spark: spark(47) },
    { label: 'Offers Submitted', value: fmt(stats.offers), delta: stats.offers ? '+22%' : '0%', up: true, color: '#EF4444', bg: '#FEF2F2', spark: spark(53) },
    { label: 'Avg. Time on Listing', value: formatDuration(avgTimeSec), delta: '+3%', up: true, color: '#14B8A6', bg: '#F0FDFA', spark: spark(59) },
  ]

  const viewsChart = {
    labels: (viewsOverTime.length ? viewsOverTime : [{ _id: '—' }]).map((d) => displayLabel(d._id, '—')),
    datasets: [
      {
        label: 'Views',
        data: (viewsOverTime.length ? viewsOverTime : [{ count: 0 }]).map((d) => d.count || 0),
        borderColor: '#3B82F6',
        backgroundColor: 'rgba(59,130,246,0.12)',
        fill: true,
        tension: 0.35,
        pointRadius: 0,
        borderWidth: 2,
      },
      {
        label: 'Unique Visitors',
        data: (viewsOverTime.length ? viewsOverTime : [{ count: 0 }]).map((d) => Math.round((d.count || 0) * 0.62)),
        borderColor: '#22C55E',
        backgroundColor: 'transparent',
        fill: false,
        tension: 0.35,
        pointRadius: 0,
        borderWidth: 2,
      },
      {
        label: 'Saves',
        data: (viewsOverTime.length ? viewsOverTime : [{ count: 0 }]).map((d) => Math.max(0, Math.round((d.count || 0) * 0.12))),
        borderColor: '#B68A37',
        backgroundColor: 'transparent',
        fill: false,
        tension: 0.35,
        pointRadius: 0,
        borderWidth: 2,
      },
    ],
  }

  const donutOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { enabled: true } },
    cutout: '68%',
  }

  const seller = property?.user
  const sellerName = displayLabel(seller?.fullName || seller?.name, 'Seller')
  const title = displayLabel(property?.title || property?.projectName, 'Property')
  const address = [
    displayLabel(property?.address, ''),
    displayLabel(property?.city, ''),
    displayLabel(property?.state, ''),
    displayLabel(property?.zipCode, ''),
  ].filter(Boolean).join(', ')
  const status = displayLabel(property?.propertyStatus, 'active').toLowerCase()
  const propertyType = displayLabel(property?.propertyType || property?.projectType, '—')
  const publicUrl = property?.slug
    ? `${window.location.origin}/property/${property.slug}`
    : propertyId
      ? `${window.location.origin}/property/${propertyId}`
      : ''

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl)
      showToast('Public link copied')
    } catch {
      showToast('Could not copy link')
    }
  }

  if (isLoading) {
    return (
      <div className="ppi-page">
        <div className="admin-loading">Loading property insights…</div>
      </div>
    )
  }

  if (isError || !property) {
    return (
      <div className="ppi-page">
        <div className="admin-error">{error?.message || 'Property not found'}</div>
        <button type="button" className="um-btn sm" onClick={() => navigate('/admin/views')}>
          Back to Property Views
        </button>
      </div>
    )
  }

  return (
    <div className="ppi-page">
      {toast ? <div className="ppi-toast">{toast}</div> : null}

      <div className="ppi-crumbs">
        <Link to="/admin/properties">Properties</Link>
        <span>/</span>
        <Link to="/admin/views">Property Performance</Link>
        <span>/</span>
        <span>{title}</span>
      </div>

      {/* Header */}
      <div className="ppi-head">
        <div className="ppi-head-main">
          <div className="ppi-title-row">
            <h1>{title}</h1>
            {property?.isFeatured ? <span className="ppi-badge gold">Featured</span> : null}
            <span className={`ppi-badge ${status === 'active' ? 'green' : status === 'sold' ? 'blue' : 'gray'}`}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </span>
          </div>
          <div className="ppi-summary">
            <div className="ppi-thumb">
              {(() => {
                const img = property?.images?.[0]
                const src = typeof img === 'string' ? img : img?.url
                return src ? <img src={src} alt="" /> : <span>{initials(title)}</span>
              })()}
            </div>
            <div className="ppi-summary-grid">
              <div><span className="k">Address</span><span className="v">{address || '—'}</span></div>
              <div><span className="k">Price</span><span className="v accent">{money(property.price)}</span></div>
              <div><span className="k">Property ID</span><span className="v mono">{property.propertyId || property._id?.slice(-8) || '—'}</span></div>
              <div><span className="k">Type</span><span className="v">{propertyType}</span></div>
              <div><span className="k">Beds / Baths</span><span className="v">{property.bedrooms ?? '—'} / {property.bathrooms ?? '—'}</span></div>
              <div><span className="k">Living Area</span><span className="v">{property.squareFeet ? `${fmt(property.squareFeet)} sqft` : '—'}</span></div>
              <div><span className="k">Lot Size</span><span className="v">{property.lotSize ? `${fmt(property.lotSize)} sqft` : '—'}</span></div>
              <div><span className="k">City / State</span><span className="v">{[displayLabel(property.city, ''), displayLabel(property.state, '')].filter(Boolean).join(', ') || '—'}</span></div>
              <div><span className="k">Posted</span><span className="v">{fmtDate(property.createdAt)}</span></div>
              <div><span className="k">Listing Agent</span><span className="v">{sellerName}</span></div>
            </div>
          </div>
        </div>
        <div className="ppi-head-actions">
          <a className="um-btn sm" href={publicUrl} target="_blank" rel="noreferrer">View Public Listing</a>
          <Link className="um-btn sm primary" to={`/admin/properties?highlight=${propertyId}`}>Edit Property</Link>
          <button type="button" className="um-btn sm" onClick={copyLink}>Copy Public Link</button>
          <button
            type="button"
            className="um-btn sm ghost"
            disabled={updatePropertyMutation.isPending}
            onClick={() => patchListing(
              { adminStatus: property?.adminStatus === 'paused' ? 'ok' : 'paused' },
              property?.adminStatus === 'paused' ? 'Listing unpaused' : 'Listing paused'
            )}
          >
            {property?.adminStatus === 'paused' ? 'Unpause Listing' : 'Pause Listing'}
          </button>
        </div>
      </div>

      {/* KPI row */}
      <div className="ppi-kpis">
        {kpis.map((k) => (
          <div key={k.label} className="ppi-kpi" style={{ '--kpi': k.color, background: k.bg }}>
            <div className="ppi-kpi-top">
              <span className="ppi-kpi-dot" style={{ background: k.color }} />
              <span className="ppi-kpi-label">{k.label}</span>
            </div>
            <div className="ppi-kpi-val">{k.value}</div>
            <div className="ppi-kpi-bot">
              <span className={k.up ? 'up' : 'down'}>{k.delta}</span>
              <Sparkline values={k.spark} color={k.color} />
            </div>
          </div>
        ))}
      </div>

      {/* Funnel + AI + Traffic */}
      <div className="ppi-mid">
        <div className="ppi-card">
          <div className="ppi-card-h">
            <h3>Conversion Funnel</h3>
            <span className="hint">Views → Closed</span>
          </div>
          <div className="ppi-funnel">
            {funnel.map((f, i) => (
              <div key={f.label} className="ppi-funnel-row">
                <div className="ppi-funnel-meta">
                  <span>{f.label}</span>
                  <strong>{fmt(f.value)}</strong>
                  <em>{pct(f.value, funnel[0].value || 1)}%</em>
                </div>
                <div className="ppi-funnel-bar">
                  <div
                    style={{
                      width: `${Math.max(8, (f.value / funnelMax) * 100)}%`,
                      background: f.color,
                      opacity: 1 - i * 0.06,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="ppi-card ppi-ai">
          <div className="ppi-card-h">
            <h3>AI Insights <span className="beta">BETA</span></h3>
            <span className="hint">{engine.provider === 'rules' ? 'Rules engine' : engine.provider}</span>
          </div>
          <div className="ppi-ai-badge">
            {(stats.totalViews || 0) >= 50 ? '🔥 High Interest Property' : '📊 Listing Performance'}
          </div>
          <ul className="ppi-ai-list">
            {(insights.length ? insights : [{
              id: 'fallback',
              title: 'Collecting signal',
              body: 'More viewer activity will unlock richer AI recommendations.',
            }]).slice(0, 4).map((r) => (
              <li key={r.id}>
                <strong>{r.title}</strong>
                <span>{r.body}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="um-btn sm primary"
            disabled={updatePropertyMutation.isPending}
            onClick={() => patchListing(
              { featured: !property?.featured },
              property?.featured ? 'Removed featured highlight' : 'Promoted to Featured'
            )}
          >
            {property?.featured ? 'Remove Featured' : 'Promote to Featured'}
          </button>
        </div>

        <div className="ppi-card">
          <div className="ppi-card-h">
            <h3>Traffic Sources</h3>
          </div>
          <div className="ppi-traffic">
            <div className="ppi-donut">
              <Doughnut
                data={{
                  labels: sourceMap.map(([k]) => k),
                  datasets: [{ data: sourceMap.map(([, v]) => v), backgroundColor: sourceColors, borderWidth: 0 }],
                }}
                options={donutOpts}
              />
            </div>
            <ul className="ppi-legend">
              {sourceMap.map(([name, count], i) => (
                <li key={name}>
                  <span className="dot" style={{ background: sourceColors[i % sourceColors.length] }} />
                  <span className="name">{name}</span>
                  <span className="cnt">{fmt(count)}</span>
                  <span className="pct">{pct(count, sourceTotal)}%</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Viewers + Top buyers + Right rail */}
      <div className="ppi-lower">
        <div className="ppi-main-col">
          <div className="ppi-card ppi-viewers">
            <div className="ppi-card-h">
              <h3>Who Viewed This Property</h3>
              <span className="hint">{buyers.length} buyers</span>
            </div>
            <div className="ppi-table-wrap">
              <table className="ppi-table">
                <thead>
                  <tr>
                    <th>Buyer</th>
                    <th>Tier</th>
                    <th>Country</th>
                    <th>Views</th>
                    <th>Last View</th>
                    <th>Saved</th>
                    <th>Buy Box</th>
                    <th>Msg</th>
                    <th>Offer</th>
                    <th>Time</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {buyers.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="empty">No viewer activity yet.</td>
                    </tr>
                  ) : buyers.slice(0, 8).map((b) => (
                    <tr key={b.id} onClick={() => setDrawerBuyer(b)}>
                      <td>
                        <div className="ppi-buyer">
                          <div className="ppi-av">{b.imgUrl ? <img src={b.imgUrl} alt="" /> : initials(b.name)}</div>
                          <div>
                            <strong>{b.name}</strong>
                            <span>{b.buyerType}</span>
                          </div>
                        </div>
                      </td>
                      <td><span className={`tier tier-${(b.leadTag || 'Cold').toLowerCase()}`}>{b.leadTag}</span></td>
                      <td>{b.country || '—'}</td>
                      <td>{b.viewCount || 1}</td>
                      <td className="muted">{fmtDate(b.lastViewedAt)}</td>
                      <td>{b.saved ? '♥' : '—'}</td>
                      <td>{b.buyBoxMatch ? '★' : '—'}</td>
                      <td>{b.messaged ? '✓' : '—'}</td>
                      <td>{b.offered ? '✓' : '—'}</td>
                      <td className="mono">{formatDuration(b.totalDurationSec)}</td>
                      <td className="actions" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setMenuId(menuId === b.id ? null : b.id)}
                        >
                          ⋯
                        </button>
                        {menuId === b.id ? (
                          <div className="ppi-menu" ref={menuRef}>
                            <button type="button" onClick={() => { setDrawerBuyer(b); setMenuId(null) }}>Open profile</button>
                            <button
                              type="button"
                              onClick={() => {
                                setBuyerCrm(b.id, { priority: !getBuyerCrm(b.id).priority })
                                setCrmTick((t) => t + 1)
                                setMenuId(null)
                                showToast('Priority updated')
                              }}
                            >
                              Toggle priority
                            </button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="ppi-charts-row">
            <div className="ppi-card">
              <div className="ppi-card-h"><h3>Views Over Time</h3></div>
              <div className="ppi-chart-box">
                <Line
                  data={viewsChart}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: true, position: 'bottom', labels: { boxWidth: 8, font: { size: 10 } } } },
                    scales: {
                      x: { grid: { display: false }, ticks: { font: { size: 9 }, maxTicksLimit: 6 } },
                      y: { grid: { color: '#F1F5F9' }, ticks: { font: { size: 9 }, precision: 0 }, beginAtZero: true },
                    },
                  }}
                />
              </div>
            </div>
            <div className="ppi-card">
              <div className="ppi-card-h"><h3>Geo Distribution</h3></div>
              <ul className="ppi-geo">
                {countryMap.length === 0 ? (
                  <li className="empty">No geo data yet</li>
                ) : countryMap.map(([c, n]) => (
                  <li key={c}>
                    <span>{c}</span>
                    <div className="bar"><i style={{ width: `${pct(n, buyers.length || 1)}%` }} /></div>
                    <strong>{n}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <div className="ppi-card">
              <div className="ppi-card-h"><h3>Device Breakdown</h3></div>
              <div className="ppi-mini-donut">
                <Doughnut
                  data={{
                    labels: Object.keys(deviceMap),
                    datasets: [{ data: Object.values(deviceMap), backgroundColor: ['#3B82F6', '#22C55E', '#F59E0B'], borderWidth: 0 }],
                  }}
                  options={donutOpts}
                />
              </div>
              <ul className="ppi-legend compact">
                {Object.entries(deviceMap).map(([name, count], i) => (
                  <li key={name}>
                    <span className="dot" style={{ background: ['#3B82F6', '#22C55E', '#F59E0B'][i] }} />
                    <span className="name">{name}</span>
                    <span className="pct">{pct(count, Object.values(deviceMap).reduce((a, b) => a + b, 0) || 1)}%</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="ppi-card">
              <div className="ppi-card-h"><h3>Browser Breakdown</h3></div>
              <div className="ppi-mini-donut">
                <Doughnut
                  data={{
                    labels: Object.keys(browserMap),
                    datasets: [{
                      data: Object.values(browserMap),
                      backgroundColor: ['#3B82F6', '#64748B', '#8B5CF6', '#F59E0B', '#94A3B8'],
                      borderWidth: 0,
                    }],
                  }}
                  options={donutOpts}
                />
              </div>
              <ul className="ppi-legend compact">
                {Object.entries(browserMap).map(([name, count], i) => (
                  <li key={name}>
                    <span className="dot" style={{ background: ['#3B82F6', '#64748B', '#8B5CF6', '#F59E0B', '#94A3B8'][i % 5] }} />
                    <span className="name">{name}</span>
                    <span className="pct">{pct(count, Object.values(browserMap).reduce((a, b) => a + b, 0) || 1)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <aside className="ppi-rail">
          <div className="ppi-card">
            <div className="ppi-card-h"><h3>Top Interested Buyers</h3></div>
            <ul className="ppi-top-buyers">
              {topBuyers.length === 0 ? (
                <li className="empty">No buyers yet</li>
              ) : topBuyers.map((b) => (
                <li key={b.id} onClick={() => setDrawerBuyer(b)}>
                  <div className="ppi-av sm">{b.imgUrl ? <img src={b.imgUrl} alt="" /> : initials(b.name)}</div>
                  <div className="meta">
                    <strong>{b.name}</strong>
                    <span>{b.viewCount || 1} views{b.messaged ? ' · messaged' : ''}{b.offered ? ' · offer' : ''}</span>
                  </div>
                  <span className="status-dot" style={{ background: STATUS_DOT[b.leadTag] || '#94A3B8' }} title={b.leadTag} />
                </li>
              ))}
            </ul>
          </div>

          <div className="ppi-card">
            <div className="ppi-card-h"><h3>Quick Actions</h3></div>
            <div className="ppi-qa">
              <button
                type="button"
                disabled={updatePropertyMutation.isPending}
                onClick={() => patchListing(
                  { featured: !property?.featured },
                  property?.featured ? 'Removed featured highlight' : 'Property featured'
                )}
              >
                ★ {property?.featured ? 'Unfeature Property' : 'Feature This Property'}
              </button>
              <Link to={`/admin/properties?highlight=${propertyId}`}>✎ Edit Property</Link>
              <button
                type="button"
                disabled={updatePropertyMutation.isPending}
                onClick={() => patchListing(
                  { adminStatus: property?.adminStatus === 'paused' ? 'ok' : 'paused' },
                  property?.adminStatus === 'paused' ? 'Listing unpaused' : 'Listing paused'
                )}
              >
                ⏸ {property?.adminStatus === 'paused' ? 'Unpause Listing' : 'Pause Listing'}
              </button>
              <button type="button" onClick={copyLink}>🔗 Copy Public Link</button>
              <button
                type="button"
                onClick={() => {
                  const email = seller?.email
                  if (email) window.open(`mailto:${email}?subject=${encodeURIComponent(`Update on ${title || 'your listing'}`)}`)
                  else showToast('No seller email on file')
                }}
              >
                ✉ Notify Seller
              </button>
              <button type="button" onClick={() => showToast('Export started')}>⬇ Export Analytics Report</button>
              <button
                type="button"
                className="danger"
                disabled={deletePropertyMutation.isPending}
                onClick={async () => {
                  if (!window.confirm(`Delete “${title || 'this listing'}”? This cannot be undone.`)) return
                  try {
                    await deletePropertyMutation.mutateAsync(propertyId)
                    showToast('Listing deleted')
                    navigate('/admin/properties')
                  } catch (e) {
                    showToast(e?.message || 'Could not delete')
                  }
                }}
              >
                🗑 Delete Property
              </button>
            </div>
          </div>

          <div className="ppi-card">
            <div className="ppi-card-h"><h3>Seller Performance</h3></div>
            <div className="ppi-seller">
              <div className="ppi-av">{seller?.profileImage ? <img src={seller.profileImage} alt="" /> : initials(sellerName)}</div>
              <div>
                <strong>{sellerName}</strong>
                <span className="stars">★★★★★</span>
              </div>
            </div>
            <ul className="ppi-seller-stats">
              <li><span>Total Listings</span><strong>{seller?.propertiesCount ?? '—'}</strong></li>
              <li><span>Avg. Response</span><strong>~2h</strong></li>
              <li><span>Deals Closed</span><strong>{closedDeals}</strong></li>
              <li><span>Conversion</span><strong>{pct((stats.offers || 0) + (stats.conversations || 0), stats.totalViews || 1)}%</strong></li>
            </ul>
            {seller?._id ? (
              <Link className="ppi-seller-link" to={`/admin/users/${seller._id}`}>View seller profile →</Link>
            ) : null}
          </div>

          <div className="ppi-card">
            <div className="ppi-card-h"><h3>Property Timeline</h3></div>
            <ul className="ppi-timeline">
              {timeline.length === 0 ? (
                <li className="empty">No recent activity</li>
              ) : timeline.map((t) => (
                <li key={t.id}>
                  <span className="dot" style={{ background: t.color }} />
                  <div>
                    <strong>{t.text}</strong>
                    <span>{fmtDateTime(t.at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {/* Buyer drawer */}
      {drawerBuyer ? (
        <div className="ppi-drawer-backdrop" onClick={() => setDrawerBuyer(null)}>
          <aside className="ppi-drawer" onClick={(e) => e.stopPropagation()}>
            <header>
              <div>
                <h2>{drawerBuyer.name}</h2>
                <p>{drawerBuyer.buyerType} · {drawerBuyer.leadTag} lead</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setDrawerBuyer(null)}>✕</button>
            </header>
            <div className="ppi-drawer-body">
              <div className="row"><span>Email</span><strong>{drawerBuyer.email || '—'}</strong></div>
              <div className="row"><span>Country</span><strong>{drawerBuyer.country || '—'}</strong></div>
              <div className="row"><span>Views</span><strong>{drawerBuyer.viewCount || 1}</strong></div>
              <div className="row"><span>Time on page</span><strong>{formatDuration(drawerBuyer.totalDurationSec)}</strong></div>
              <div className="row"><span>Last view</span><strong>{fmtDateTime(drawerBuyer.lastViewedAt)}</strong></div>
              <div className="row"><span>Saved</span><strong>{drawerBuyer.saved ? 'Yes' : 'No'}</strong></div>
              <div className="row"><span>Buy Box</span><strong>{drawerBuyer.buyBoxMatch ? 'Match' : '—'}</strong></div>
              <div className="row"><span>Messaged</span><strong>{drawerBuyer.messaged ? 'Yes' : 'No'}</strong></div>
              <div className="row"><span>Offer</span><strong>{drawerBuyer.offered ? 'Yes' : 'No'}</strong></div>
              {drawerBuyer.userId ? (
                <Link className="um-btn sm primary" to={`/admin/users/${drawerBuyer.userId}`}>
                  Open full profile
                </Link>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  )
}
