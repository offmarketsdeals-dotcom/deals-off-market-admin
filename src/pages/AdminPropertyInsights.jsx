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
  if (!v) return ''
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
const hashIdx = (s = '', mod = 4) => {
  let h = 0
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h % mod
}
const cap = (s = '') => s.charAt(0).toUpperCase() + s.slice(1)

const STATUS_DOT = {
  Hot: '#EF4444',
  Warm: '#F59E0B',
  Cold: '#94A3B8',
  Converted: '#16A34A',
}

const RANGES = [
  { value: '7', label: 'Last 7 Days' },
  { value: '30', label: 'Last 30 Days' },
  { value: '90', label: 'Last 90 Days' },
  { value: 'all', label: 'All Time' },
]

const ICONS = {
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.3c2.2.6 3.5 2.4 3.5 5.7" /></>,
  cube: <><path d="M12 2.5l8.5 4.7v9.6L12 21.5l-8.5-4.7V7.2z" /><path d="M3.8 7.1L12 12l8.2-4.9M12 12v9.3" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 6.5L12 13l8.5-6.5" /></>,
  heart: <path d="M12 20.5s-8-4.9-8-11A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5c0 6.1-8 11-8 11z" />,
  tag: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.2" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  pin: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  home: <><path d="M3 11l9-7.5 9 7.5M5.5 9.5V20h13V9.5" /><path d="M10 20v-5.5h4V20" /></>,
  bed: <><path d="M3 18V6M3 14h18v4M21 14v-2.5A2.5 2.5 0 0 0 18.5 9H11v5" /><circle cx="7" cy="11" r="1.6" /></>,
  bath: <path d="M4 12h16v2.5A4.5 4.5 0 0 1 15.5 19h-7A4.5 4.5 0 0 1 4 14.5zM6 12V6a2 2 0 0 1 3.5-1.3M7 19l-1 2M17 19l1 2" />,
  area: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M9 15l6-6M10 9h5v5" /></>,
  edit: <><path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z" /><path d="M14.5 6.5l3 3" /></>,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" />,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  image: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4.5 4 3.5 3-2.5 4.5 3.5" /></>,
  chart: <path d="M4 20v-7M10 20V8M16 20v-9M21 20H3" />,
  pause: <><rect x="6" y="4.5" width="4" height="15" rx="1" /><rect x="14" y="4.5" width="4" height="15" rx="1" /></>,
  bell: <path d="M6 17v-6a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />,
  crown: <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" />,
  bulb: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
  down: <path d="M6 9l6 6 6-6" />,
  monitor: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
}

function Icon({ name, size = 18, className = '' }) {
  return (
    <svg
      className={`li-ico ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  )
}

const SUGGEST_ICONS = ['star', 'image', 'chart']
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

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
  const [range, setRange] = useState('30')
  const [showAllBuyers, setShowAllBuyers] = useState(false)
  const menuRef = useRef(null)

  const property = data?.data?.property
  const stats = data?.data?.stats || {}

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

  const matchesApprox = Number(stats.matches || 0) // real count of Buy Boxes this listing satisfies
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
    { label: 'Views', value: stats.totalViews || 0 },
    { label: 'Unique Visitors', value: stats.uniqueViewers || 0 },
    { label: 'Buy Box Matches', value: matchesApprox },
    { label: 'Messages', value: stats.conversations || 0 },
    { label: 'Offers', value: stats.offers || 0 },
    { label: 'Closed Deals', value: closedDeals },
  ]

  const sourceMap = useMemo(() => {
    const map = {}
    buyers.forEach((b) => {
      const srcs = b.sources?.length ? b.sources : [b.source || 'Direct']
      srcs.forEach((src) => {
        const key = cap(displayLabel(src, 'Direct'))
        map[key] = (map[key] || 0) + Number(b.viewCount || 1)
      })
    })
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 6)
  }, [buyers])

  const sourceTotal = sourceMap.reduce((s, [, v]) => s + v, 0)
  const sourceColors = ['#16A34A', '#4ADE80', '#BBF7D0', '#F59E0B', '#3B82F6', '#94A3B8']

  const geo = useMemo(() => {
    const map = {}
    let unknown = 0
    buyers.forEach((b) => {
      const c = b.country
      if (!c || c === '—' || c === 'Unknown') { unknown += 1; return }
      map[c] = (map[c] || 0) + Number(b.viewCount || 1)
    })
    return { rows: Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5), unknown }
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
        text: `New offer submitted by ${o.user?.fullName || o.user?.name || 'Buyer'}`,
        at: o.at || o.createdAt,
        color: '#16A34A',
      })
    })
    ;(savesData?.data || []).slice(0, 3).forEach((s) => {
      items.push({
        id: `s-${s._id}`,
        text: `Property saved by ${s.user?.fullName || s.user?.name || 'Buyer'}`,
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
    { label: 'Total Views', value: fmt(stats.totalViews), icon: 'eye', tone: 'green' },
    { label: 'Unique Visitors', value: fmt(stats.uniqueViewers), icon: 'users', tone: 'blue' },
    { label: 'Buy Box Matches', value: fmt(matchesApprox), icon: 'cube', tone: 'mint' },
    { label: 'Messages', value: fmt(stats.conversations), icon: 'mail', tone: 'violet' },
    { label: 'Saves', value: fmt(stats.saves), icon: 'heart', tone: 'rose' },
    { label: 'Offers', value: fmt(stats.offers), icon: 'tag', tone: 'amber' },
    { label: 'Avg. Time on Listing', value: avgTimeSec ? formatDuration(avgTimeSec) : 'N/A', icon: 'clock', tone: 'teal' },
  ]

  // Views over time: daily buckets built from the hourly view log the viewers endpoint returns.
  const series = useMemo(() => {
    const logs = viewersData?.data?.timeline || []
    const byDay = new Map()
    logs.forEach((l) => {
      const d = new Date(l.time)
      if (Number.isNaN(d.getTime())) return
      const k = dayKey(d)
      byDay.set(k, (byDay.get(k) || 0) + Number(l.views || 0))
    })
    if (!byDay.size) return []
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    let start
    if (range === 'all') {
      const first = [...byDay.keys()].sort()[0]
      const [y, m, d] = first.split('-').map(Number)
      start = new Date(y, m - 1, d)
    } else {
      start = new Date(today)
      start.setDate(start.getDate() - (Number(range) - 1))
    }
    const out = []
    for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      out.push({
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        count: byDay.get(dayKey(d)) || 0,
      })
    }
    return out
  }, [viewersData, range])

  const seriesTotal = series.reduce((s, p) => s + p.count, 0)

  const viewsChart = {
    labels: series.map((p) => p.label),
    datasets: [
      {
        label: 'Views',
        data: series.map((p) => p.count),
        borderColor: '#16A34A',
        backgroundColor: (ctx) => {
          const { chart } = ctx
          const area = chart.chartArea
          if (!area) return 'rgba(22,163,74,0.14)'
          const g = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom)
          g.addColorStop(0, 'rgba(22,163,74,0.28)')
          g.addColorStop(1, 'rgba(22,163,74,0.02)')
          return g
        },
        fill: true,
        tension: 0.38,
        borderWidth: 2.25,
        pointRadius: series.length <= 16 ? 4 : 0,
        pointHoverRadius: 5,
        pointBackgroundColor: '#fff',
        pointBorderColor: '#16A34A',
        pointBorderWidth: 2,
      },
    ],
  }

  const viewsOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 11 }, color: '#475569', maxTicksLimit: 8, maxRotation: 0 } },
      y: { grid: { color: '#EEF2F0' }, border: { display: false }, ticks: { font: { size: 11 }, color: '#475569', precision: 0, maxTicksLimit: 5 }, beginAtZero: true },
    },
  }

  const donutData = {
    labels: sourceMap.length ? sourceMap.map(([k]) => k) : ['No data'],
    datasets: [{
      data: sourceMap.length ? sourceMap.map(([, v]) => v) : [1],
      backgroundColor: sourceMap.length ? sourceColors : ['#E5E7EB'],
      borderWidth: sourceMap.length > 1 ? 2 : 0,
      borderColor: '#fff',
    }],
  }
  const donutOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { enabled: sourceMap.length > 0 } },
    cutout: '72%',
  }

  const seller = property?.user
  const sellerName = displayLabel(seller?.fullName || seller?.name, 'Seller')
  const title = displayLabel(property?.title || property?.projectName, 'Property')
  const addr = property?.location?.address || {}
  const cityState = [
    displayLabel(addr.city || property?.city, ''),
    displayLabel(addr.state || property?.state, ''),
  ].filter(Boolean).join(', ')
  const zip = displayLabel(addr.zipCode || property?.zipCode, '')
  const address = [
    displayLabel(addr.streetAddress || (typeof property?.address === 'string' ? property.address : ''), ''),
    zip && cityState ? `${zip}, ${cityState}` : (zip || cityState),
  ].filter(Boolean).join(', ')
  const status = displayLabel(property?.propertyStatus, 'active').toLowerCase()
  const statusLabel = status.split('_').map(cap).join(' ')
  const paused = property?.adminStatus === 'paused'
  const propertyType = displayLabel(property?.propertyType || property?.projectType, '')
  const area = property?.area || property?.squareFeet
  const mainImg = (() => {
    const imgs = property?.images || []
    const img = imgs[property?.mainPhotoIndex || 0] || imgs[0]
    return typeof img === 'string' ? img : img?.url
  })()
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

  const toggleFeatured = (okOn, okOff) => patchListing(
    { featured: !property?.featured },
    property?.featured ? okOff : okOn
  )
  const togglePause = () => patchListing(
    { adminStatus: paused ? 'ok' : 'paused' },
    paused ? 'Listing unpaused' : 'Listing paused'
  )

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
        <button type="button" className="um-btn sm" onClick={() => navigate('/admin/properties')}>
          Back to Properties
        </button>
      </div>
    )
  }

  const visibleBuyers = showAllBuyers ? buyers : buyers.slice(0, 8)
  const suggestions = insights.slice(0, 3)

  return (
    <div className="ppi-page">
      {toast ? <div className="li-toast">{toast}</div> : null}

      {/* Top bar */}
      <div className="li-topbar">
        <Link to="/admin/properties" className="li-back">
          <Icon name="back" size={18} />
          <span>Back to Properties</span>
        </Link>
        <h1 className="li-page-title">Listing Insights</h1>
        <label className="li-range">
          <select value={range} onChange={(e) => setRange(e.target.value)} aria-label="Views Over Time range">
            {RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <Icon name="down" size={16} className="li-range-caret" />
        </label>
      </div>

      {/* Property header card */}
      <section className="li-card li-head">
        <div className="li-photo">
          {mainImg ? <img src={mainImg} alt="" /> : <span>{initials(title)}</span>}
        </div>
        <div className="li-head-main">
          <div className="li-title-row">
            <h2>{title}</h2>
            <span className={`li-pill ${status === 'active' ? 'green' : status === 'sold' ? 'blue' : 'amber'}`}>{statusLabel}</span>
            {paused ? <span className="li-pill gray">Paused</span> : null}
            {property?.featured ? <span className="li-pill gold">Featured</span> : null}
            {money(property.price) ? <span className="li-price">{money(property.price)}</span> : null}
          </div>
          <div className="li-meta-grid">
            <div className="li-meta-col">
            <span className="li-meta"><Icon name="pin" size={16} />{address || '—'}</span>
            <span className="li-meta"><Icon name="calendar" size={16} />Listed {fmtDate(property.createdAt)}</span>
            </div>
            <div className="li-meta-row">
            {propertyType ? <span className="li-meta"><Icon name="home" size={16} />{propertyType}</span> : null}
            {property.bedrooms != null ? <span className="li-meta"><Icon name="bed" size={16} />{property.bedrooms} Beds</span> : null}
            {property.bathrooms != null ? <span className="li-meta"><Icon name="bath" size={16} />{property.bathrooms} Bath</span> : null}
            {area ? <span className="li-meta"><Icon name="area" size={16} />{fmt(area)} Sqft</span> : null}
            </div>
          </div>
        </div>
        <div className="li-head-actions">
          <Link className="li-btn gold" to={`/admin/properties?highlight=${propertyId}`}>
            <Icon name="edit" size={15} />Edit Property
          </Link>
          <a className="li-btn" href={publicUrl} target="_blank" rel="noreferrer">
            <Icon name="external" size={15} />View Public
          </a>
          <button type="button" className="li-btn" onClick={copyLink}>
            <Icon name="link" size={15} />Copy Link
          </button>
        </div>
      </section>

      {/* KPI tiles */}
      <div className="li-kpis">
        {kpis.map((k) => (
          <div key={k.label} className={`li-kpi ${k.tone}`}>
            <Icon name={k.icon} size={26} />
            <div className="li-kpi-val">{k.value}</div>
            <div className="li-kpi-label">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Funnel + Suggestions + Traffic */}
      <div className="li-mid">
        <section className="li-card li-pad">
          <div className="li-card-h">
            <h3>Conversion Funnel <Icon name="info" size={15} className="li-info" /></h3>
            <span className="li-hint">Views → Closed</span>
          </div>
          <div className="li-funnel">
            {funnel.map((f) => {
              const p = pct(f.value, funnel[0].value)
              return (
                <div key={f.label} className="li-funnel-row">
                  <span className="li-funnel-label">{f.label}</span>
                  <div className="li-funnel-track"><i style={{ width: `${Math.min(100, p)}%` }} /></div>
                  <strong className="li-funnel-n">{fmt(f.value)}</strong>
                  <span className="li-funnel-p">{p}%</span>
                </div>
              )
            })}
          </div>
        </section>

        <section className="li-card li-pad li-suggest">
          <div className="li-card-h">
            <h3><Icon name="bulb" size={19} className="li-gold-ico" /> Suggestions</h3>
          </div>
          <ul className="li-suggest-list">
            {suggestions.length === 0 ? (
              <li className="li-suggest-empty">No suggestions yet. They appear once this listing has enough views and activity.</li>
            ) : suggestions.map((r, i) => (
              <li key={r.id}>
                <span className="li-suggest-ico"><Icon name={SUGGEST_ICONS[i % SUGGEST_ICONS.length]} size={19} /></span>
                <div>
                  <strong>{r.title}</strong>
                  <span>{r.body}</span>
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="li-btn gold solid"
            disabled={updatePropertyMutation.isPending}
            onClick={() => toggleFeatured('Promoted to Featured', 'Removed featured highlight')}
          >
            <Icon name="crown" size={16} />{property?.featured ? 'Remove Featured' : 'Promote to Featured'}
          </button>
        </section>

        <section className="li-card li-pad">
          <div className="li-card-h"><h3>Traffic Sources</h3></div>
          <div className="li-traffic">
            <div className="li-donut">
              <Doughnut data={donutData} options={donutOpts} />
              <div className="li-donut-c">
                <strong>{fmt(sourceTotal)}</strong>
                <span>Views</span>
              </div>
            </div>
            {sourceMap.length === 0 ? (
              <p className="li-empty-note">No traffic sources recorded yet.</p>
            ) : (
              <ul className="li-legend">
                {sourceMap.map(([name, count], i) => (
                  <li key={name}>
                    <span className="dot" style={{ background: sourceColors[i % sourceColors.length] }} />
                    <span className="name">{name}</span>
                    <span className="cnt">{fmt(count)}</span>
                    <span className="pct">{Math.round(pct(count, sourceTotal))}%</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Lower grid: main column + right rail */}
      <div className="li-lower">
        <div className="li-main-col">
          <section className="li-card li-pad">
            <div className="li-card-h">
              <h3>Who Viewed This Property</h3>
              <span className="li-hint">{buyers.length} {buyers.length === 1 ? 'buyer' : 'buyers'}</span>
            </div>
            <div className="li-table-wrap">
              <table className="li-table">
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
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {buyers.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="empty">No viewer activity yet.</td>
                    </tr>
                  ) : visibleBuyers.map((b) => (
                    <tr key={b.id} onClick={() => setDrawerBuyer(b)}>
                      <td>
                        <div className="li-buyer">
                          <span className={`li-av tone${hashIdx(b.id)}`}>{b.imgUrl ? <img src={b.imgUrl} alt="" /> : initials(b.name)}</span>
                          <span className="li-buyer-name">{b.name}</span>
                        </div>
                      </td>
                      <td><span className={`li-tier tier-${(b.leadTag || 'Cold').toLowerCase()}`}>{b.leadTag}</span></td>
                      <td>{b.country && b.country !== '—' ? b.country : '—'}</td>
                      <td>{b.viewCount || 1}</td>
                      <td>{fmtDate(b.lastViewedAt)}</td>
                      <td>{b.saved ? 'Yes' : '—'}</td>
                      <td>{b.buyBoxMatch ? 'Match' : '—'}</td>
                      <td>{b.messaged ? 'Yes' : '—'}</td>
                      <td>{b.offered ? 'Yes' : '—'}</td>
                      <td className="mono">{formatDuration(b.totalDurationSec)}</td>
                      <td className="actions" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="li-dots"
                          aria-label="Buyer actions"
                          onClick={() => setMenuId(menuId === b.id ? null : b.id)}
                        >
                          ⋯
                        </button>
                        {menuId === b.id ? (
                          <div className="li-menu" ref={menuRef}>
                            <button type="button" onClick={() => { setDrawerBuyer(b); setMenuId(null) }}>Open profile</button>
                            <button
                              type="button"
                              onClick={() => {
                                setBuyerCrm(b.id, { priority: !getBuyerCrm(b.id).priority })
                                setCrmTick((t) => t + 1)
                                setMenuId(null)
                                showToast('Priority saved in this browser only — not synced to the server')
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
            {buyers.length > 8 ? (
              <button type="button" className="li-link-btn" onClick={() => setShowAllBuyers((v) => !v)}>
                {showAllBuyers ? 'Show fewer' : `Show all ${buyers.length} buyers`}
              </button>
            ) : null}
          </section>

          <div className="li-trio">
            <section className="li-card li-pad">
              <div className="li-card-h">
                <h3>Views Over Time <Icon name="info" size={15} className="li-info" /></h3>
              </div>
              {series.length === 0 || seriesTotal === 0 ? (
                <p className="li-empty-note">No views recorded in this period.</p>
              ) : (
                <div className="li-chart-box">
                  <Line data={viewsChart} options={viewsOpts} />
                </div>
              )}
            </section>

            <section className="li-card li-pad">
              <div className="li-card-h">
                <h3><Icon name="pin" size={18} className="li-geo-ico" /> Geo Distribution</h3>
              </div>
              {geo.rows.length === 0 ? (
                <p className="li-empty-note">No location data recorded yet.</p>
              ) : (
                <ul className="li-geo">
                  {geo.rows.map(([c, n]) => (
                    <li key={c}>
                      <div className="li-geo-top"><span>{c}</span><strong>{fmt(n)}</strong></div>
                      <div className="li-bar"><i style={{ width: `${Math.max(4, pct(n, geo.rows[0][1]))}%` }} /></div>
                    </li>
                  ))}
                </ul>
              )}
              {geo.unknown > 0 && geo.rows.length > 0 ? (
                <p className="li-foot-note">{geo.unknown} {geo.unknown === 1 ? 'buyer' : 'buyers'} without location</p>
              ) : null}
            </section>

            <section className="li-card li-pad">
              <div className="li-card-h">
                <h3><Icon name="monitor" size={18} className="li-geo-ico" /> Device &amp; Browser</h3>
              </div>
              <p className="li-empty-note">Visitor device and browser are not recorded yet, so no breakdown is shown.</p>
            </section>
          </div>
        </div>

        <aside className="li-rail">
          <section className="li-card li-pad">
            <div className="li-card-h"><h3>Top Interested Buyers</h3></div>
            <ul className="li-top-buyers">
              {topBuyers.length === 0 ? (
                <li className="empty">No buyers yet</li>
              ) : topBuyers.map((b) => (
                <li key={b.id} onClick={() => setDrawerBuyer(b)}>
                  <span className={`li-av lg tone${hashIdx(b.id)}`}>{b.imgUrl ? <img src={b.imgUrl} alt="" /> : initials(b.name)}</span>
                  <div className="meta">
                    <strong>{b.name}</strong>
                    <span>{b.viewCount || 1} views{b.messaged ? ' · messaged' : ''}{b.offered ? ' · offer' : ''}</span>
                  </div>
                  <span className="li-status-dot" style={{ background: STATUS_DOT[b.leadTag] || '#94A3B8' }} title={b.leadTag} />
                </li>
              ))}
            </ul>
          </section>

          <section className="li-card li-pad">
            <div className="li-card-h"><h3>Quick Actions</h3></div>
            <div className="li-qa">
              <button
                type="button"
                disabled={updatePropertyMutation.isPending}
                onClick={() => toggleFeatured('Property featured', 'Removed featured highlight')}
              >
                <Icon name="star" size={18} className="gold" />{property?.featured ? 'Unfeature Property' : 'Feature This Property'}
              </button>
              <Link to={`/admin/properties?highlight=${propertyId}`}>
                <Icon name="edit" size={18} className="gold" />Edit Property
              </Link>
              <button type="button" disabled={updatePropertyMutation.isPending} onClick={togglePause}>
                <Icon name="pause" size={18} className="gold" />{paused ? 'Unpause Listing' : 'Pause Listing'}
              </button>
              <button type="button" onClick={copyLink}>
                <Icon name="link" size={18} className="gold" />Copy Public Link
              </button>
              <button
                type="button"
                onClick={() => {
                  const email = seller?.email
                  if (email) window.open(`mailto:${email}?subject=${encodeURIComponent(`Update on ${title || 'your listing'}`)}`)
                  else showToast('No seller email on file')
                }}
              >
                <Icon name="bell" size={18} className="gold" />Notify Seller
              </button>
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
                <Icon name="trash" size={18} />Delete Property
              </button>
            </div>
          </section>
        </aside>
      </div>

      {/* Seller + activity (kept from the previous page) */}
      <div className="li-extra">
        <section className="li-card li-pad">
          <div className="li-card-h"><h3>Seller Performance</h3></div>
          <div className="li-seller">
            <span className="li-av lg tone0">{seller?.imgUrl || seller?.profileImage ? <img src={seller.imgUrl || seller.profileImage} alt="" /> : initials(sellerName)}</span>
            <strong>{sellerName}</strong>
          </div>
          <ul className="li-seller-stats">
            <li><span>Total Listings</span><strong>{seller?.propertiesCount ?? '—'}</strong></li>
            <li><span>Deals Closed</span><strong>{closedDeals}</strong></li>
            <li><span>Conversion</span><strong>{pct((stats.offers || 0) + (stats.conversations || 0), stats.totalViews || 1)}%</strong></li>
          </ul>
          {seller?._id ? (
            <Link className="li-link-btn" to={`/admin/users/${seller._id}`}>View seller profile →</Link>
          ) : null}
        </section>

        <section className="li-card li-pad">
          <div className="li-card-h"><h3>Property Timeline</h3></div>
          <ul className="li-timeline">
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
        </section>
      </div>

      {/* Buyer drawer */}
      {drawerBuyer ? (
        <div className="li-drawer-backdrop" onClick={() => setDrawerBuyer(null)}>
          <aside className="li-drawer" onClick={(e) => e.stopPropagation()}>
            <header>
              <div>
                <h2>{drawerBuyer.name}</h2>
                <p>{drawerBuyer.buyerType} · {drawerBuyer.leadTag} lead</p>
              </div>
              <button type="button" className="li-dots" aria-label="Close" onClick={() => setDrawerBuyer(null)}>✕</button>
            </header>
            <div className="li-drawer-body">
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
                <Link className="li-btn gold solid" to={`/admin/users/${drawerBuyer.userId}`}>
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
