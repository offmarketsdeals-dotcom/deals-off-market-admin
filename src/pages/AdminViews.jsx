import { useEffect, useMemo, useRef, useState } from 'react'
import { openEmailApp } from '../utils/contact'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Line } from 'react-chartjs-2'
import { useApiCall, createQueryFetcher } from '../hooks/useApiCall'
import {
  useAdminViewsOverview,
  useAdminPropertyInsights,
  useAdminPropertyViewers,
  useUpdateAdminProperty,
  useDeleteAdminProperty,
} from '../hooks/useAdminQueries'
import '../components/Charts/chartSetup'
import config from '../api/config'
import {
  enrichProperty,
  getPropertyMeta,
  setPropertyMeta,
  formatDuration,
  HEAT_FORMULA,
  formatMoney,
  formatDate,
  timeAgo,
  listingTypeLabel,
  publicPropertyUrl,
  propertyImage,
  cityState,
  addressLine,
  canPause,
  canUnpause,
} from '../utils/propertyAdmin'
import { Modal, ActionButton, Avatar, ImageWithPlaceholder, Select, TableScroll } from '../components/ui'
import './AdminUsers.css'
import './AdminProperties.css'
import './AdminViews.css'
import { formatPhone } from '../utils/phone'

const ICONS = {
  views: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  users: <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  box: <><path d="M21 8l-9-5-9 5v8l9 5 9-5z" /><path d="M3.3 7.5L12 12.5l8.7-5M12 22V12.5" /></>,
  heart: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z" />,
  chat: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  sms: <><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><line x1="8" y1="9" x2="16" y2="9" /><line x1="8" y1="13" x2="13" y2="13" /></>,
  search: <><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,
  refresh: <><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
  external: <><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><path d="M15 3h6v6" /><path d="M10 14L21 3" /></>,
  more: <><circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></>,
  funnel: <path d="M22 3H2l8 9.5V19l4 2v-8.5z" />,
  bars: <><path d="M3 20h18" /><rect x="5" y="10" width="3" height="8" rx="0.5" /><rect x="10.5" y="5" width="3" height="13" rx="0.5" /><rect x="16" y="13" width="3" height="5" rx="0.5" /></>,
  share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></>,
  spark: <><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" /></>,
  flame: <path d="M12 22c4 0 7-2.7 7-7 0-3-1.8-5-3.5-7.2C14.5 6.4 14 4.5 14 3c-3 1.5-5 4.3-5 7.5-1-.8-1.5-2-1.5-3C5.5 9 5 11 5 15c0 4.3 3 7 7 7z" />,
  trend: <><polyline points="3 17 9 11 13 15 21 7" /><polyline points="15 7 21 7 21 13" /></>,
  star: <polygon points="12 2 15.1 8.6 22 9.3 16.8 14 18.2 21 12 17.5 5.8 21 7.2 14 2 9.3 8.9 8.6" />,
  alert: <><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M22 7l-10 6L2 7" /></>,
  tag: <><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z" /><circle cx="7" cy="7" r="1.2" /></>,
  link: <><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></>,
  bolt: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10" />,
  pause: <><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></>,
  info: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></>,
  arrow: <><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></>,
  home: <><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></>,
  plusc: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></>,
  route: <><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6" /></>,
  bed: <path d="M2 18v-7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v7M2 15h20M6 9V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" />,
  building: <><rect x="4" y="3" width="16" height="18" rx="1" /><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2" /></>,
}

const Icon = ({ name, size = 16, sw = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
)

const MENU = [
  { id: 'view', label: 'View Listing' },
  { id: 'edit', label: 'Edit Listing' },
  { id: 'seller', label: 'View Seller' },
  { id: 'analytics', label: 'View Analytics' },
  { id: 'feature', label: 'Feature Listing' },
  { id: 'link', label: 'Copy Public Link' },
  { id: 'pause', label: 'Pause / Unpublish' },
  { id: 'delete', label: 'Delete Listing', danger: true },
]

const SOURCE_META = {
  direct: { label: 'Direct', color: '#166534' },
  google: { label: 'Google', color: '#3B82F6' },
  facebook: { label: 'Facebook', color: '#6366F1' },
  email: { label: 'Email', color: '#B68A37' },
  buybox: { label: 'Buy Box', color: '#8B5CF6' },
  shared: { label: 'Shared link', color: '#0EA5E9' },
  other: { label: 'Other', color: '#9CA3AF' },
}

const weekLabels = () => {
  const arr = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    arr.push(d.toLocaleString('en-US', { month: 'short', day: 'numeric' }))
  }
  return arr
}

const pct = (v, total) => (total > 0 ? Math.round((v / total) * 1000) / 10 : 0)
const cap = (s) => String(s || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())
const initials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  return (parts[0][0] + (parts[1] ? parts[1][0] : parts[0][1] || '')).toUpperCase()
}

function PvAvatar({ src, name, anon, size = 48 }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [src])
  return (
    <span className={`pv-av${anon ? ' anon' : ''}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}>
      {src && !failed && !anon ? <img src={src} alt="" onError={() => setFailed(true)} /> : (anon ? '?' : initials(name))}
    </span>
  )
}

function ContactModal({ kind, users, busy, onClose, onSend }) {
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const isEmail = kind === 'email'
  const max = isEmail ? 5000 : 480
  const canSend = !busy && message.trim() && (!isEmail || subject.trim())
  return (
    <div className="pv-modal-backdrop" onClick={onClose}>
      <div className="pv-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h3>{isEmail ? 'Send email' : 'Send SMS'} to {users.length === 1 ? users[0].name : `${users.length} buyers`}</h3>
        {isEmail && (
          <label>Subject<input value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} autoFocus /></label>
        )}
        <label>
          Message
          <textarea rows={6} maxLength={max} value={message} onChange={(e) => setMessage(e.target.value)} />
          <span className="pv-hint">{message.length}/{max}</span>
        </label>
        {!isEmail && <p className="pv-hint">SMS is sent through GoHighLevel. If it is not connected the send will report an error.</p>}
        <div className="pv-modal-actions">
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="um-btn primary" disabled={!canSend} onClick={() => onSend({ subject: subject.trim(), message: message.trim() })}>
            {busy ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Donut({ rows, total }) {
  const r = 52
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <svg viewBox="0 0 140 140" className="pv-donut-svg" role="img" aria-label="Traffic sources">
      <circle cx="70" cy="70" r={r} fill="none" stroke="#EEF0F3" strokeWidth="16" />
      {rows.map((row) => {
        const len = (row.count / total) * c
        const el = (
          <circle
            key={row.source}
            cx="70" cy="70" r={r} fill="none"
            stroke={row.color} strokeWidth="16"
            strokeDasharray={`${len} ${c - len}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 70 70)"
          />
        )
        offset += len
        return el
      })}
      <text x="70" y="70" textAnchor="middle" className="pv-donut-num">{total.toLocaleString()}</text>
      <text x="70" y="90" textAnchor="middle" className="pv-donut-lbl">Total</text>
    </svg>
  )
}

const AdminViews = () => {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(8)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({
    city: 'all',
    seller: 'all',
    status: 'all',
    featured: 'all',
    propertyType: 'all',
    hasMatches: 'all',
    hasOffers: 'all',
    hasMessages: 'all',
    minViews: '',
    maxViews: '',
  })
  const [selected, setSelected] = useState(() => new Set())
  const [focusId, setFocusId] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState('viewers')
  const [menuId, setMenuId] = useState(null)
  const [metaTick, setMetaTick] = useState(0)
  const [toast, setToast] = useState('')
  const [pickedViewers, setPickedViewers] = useState(() => new Set())
  const [compose, setCompose] = useState(null) // { kind: 'email' | 'sms', users: [{ id, name }] }
  const [sending, setSending] = useState(false)
  const [activeKpi, setActiveKpi] = useState(null) // views | unique | time | matches | saves | leads
  const [vSearch, setVSearch] = useState('')
  const [vVisitor, setVVisitor] = useState('all')
  const [vAction, setVAction] = useState('all')
  const [vInterest, setVInterest] = useState('all')
  const [vContact, setVContact] = useState('all')
  const [vRange, setVRange] = useState('all')
  const [vSort, setVSort] = useState('recent')
  const menuRef = useRef(null)

  const queryClient = useQueryClient()
  const { data, isLoading, error, refetch } = useAdminViewsOverview(1, 500)
  const { data: insightsData, isLoading: insightsLoading } = useAdminPropertyInsights(focusId)
  const { data: viewersData, isLoading: viewersLoading } = useAdminPropertyViewers(focusId, !!focusId)
  const { data: analyticsData } = useQuery({
    queryKey: ['admin', 'viewsAnalytics', focusId || 'all'],
    queryFn: createQueryFetcher(`/admin/views/analytics${focusId ? `?propertyId=${focusId}` : ''}`),
    staleTime: 2 * 60 * 1000,
    retry: 1,
  })
  const { data: activityData, isLoading: activityLoading } = useQuery({
    queryKey: ['admin', 'viewsActivity', focusId],
    queryFn: createQueryFetcher(`/admin/views/property/${focusId}/activity`),
    enabled: !!focusId && modalOpen,
    staleTime: 60 * 1000,
    retry: 1,
  })
  const { apiCall } = useApiCall()
  const updatePropertyMutation = useUpdateAdminProperty()
  const deletePropertyMutation = useDeleteAdminProperty()

  useEffect(() => {
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuId(null)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const menuWrap = (id) => ({ ref: menuId === id ? menuRef : null })

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2800)
  }

  const rawList = data?.data || []
  const meta = data?.meta || {}

  const enriched = useMemo(() => {
    void metaTick
    return rawList.map((p) =>
      enrichProperty(p, {
        owner: p.owner || null,
        meta: getPropertyMeta(p._id),
      })
    )
  }, [rawList, metaTick])

  const drawer = useMemo(() => (focusId ? enriched.find((p) => p._id === focusId) || null : null), [enriched, focusId])

  const totals = useMemo(() => {
    const views = meta.totalViews ?? enriched.reduce((s, p) => s + (p.engagement.views || 0), 0)
    return {
      views,
      unique: meta.uniqueVisitors ?? 0,
      avgTime: formatDuration(meta.avgTimeSec),
      matches: enriched.reduce((s, p) => s + (p.engagement.matches || 0), 0),
      saves: enriched.reduce((s, p) => s + (p.engagement.saves || 0), 0),
      leads: enriched.reduce((s, p) => s + (p.engagement.conversations || 0) + (p.engagement.offers || 0), 0),
    }
  }, [enriched, meta])

  const liveStats = insightsData?.data?.stats
  const viewersRaw = viewersData?.data?.viewers || viewersData?.data || []
  const viewerSummary = viewersData?.data?.summary || null

  // KPI numbers: the focused listing when one is selected, otherwise the marketplace totals.
  const kpiVals = useMemo(() => {
    if (drawer) {
      const e = drawer.engagement
      return {
        views: liveStats?.totalViews ?? e.views,
        unique: liveStats?.uniqueViewers ?? e.unique,
        avgTime: e.avgTime,
        matches: liveStats?.matches ?? e.matches,
        saves: liveStats?.saves ?? e.saves,
        leads: liveStats ? (liveStats.conversations || 0) + (liveStats.offers || 0) : (e.conversations || 0) + (e.offers || 0),
      }
    }
    return totals
  }, [drawer, liveStats, totals])

  const series = useMemo(() => {
    const s = analyticsData?.data?.series || (!focusId ? meta.series : null) || []
    return {
      labels: s.length ? s.map((d) => new Date(d.date + 'T00:00:00').toLocaleString('en-US', { month: 'short', day: 'numeric' })) : weekLabels(),
      views: s.length ? s.map((d) => d.views) : [0, 0, 0, 0, 0, 0, 0],
    }
  }, [analyticsData, meta, focusId])

  const sources = useMemo(() => {
    const rows = analyticsData?.data?.sources || []
    const total = rows.reduce((s, r) => s + r.count, 0)
    return {
      total,
      rows: rows.map((r) => {
        const m = SOURCE_META[r.source] || { label: cap(r.source) || "Direct", color: SOURCE_META.other.color }
        return { ...r, label: m.label, color: m.color, pct: pct(r.count, total) }
      }),
    }
  }, [analyticsData])

  const insights = useMemo(() => {
    const best = (list, score, min = 1) => {
      const sorted = [...list].map((p) => ({ p, v: score(p) })).filter((x) => x.v >= min).sort((a, b) => b.v - a.v)
      return sorted[0] || null
    }
    const trending = best(enriched, (p) => p.engagement.views7d)
    const growth = best(enriched, (p) => p.engagement.views7d - p.engagement.viewsPrev7d)
    const mostSaved = best(enriched, (p) => p.engagement.saves)
    const lowConv = [...enriched]
      .filter((p) => p.engagement.views >= 20)
      .map((p) => ({ p, rate: (p.engagement.offers + p.engagement.conversations) / p.engagement.views }))
      .sort((a, b) => a.rate - b.rate || b.p.engagement.views - a.p.engagement.views)[0] || null
    const mostMatches = best(enriched, (p) => p.engagement.matches)
    return [
      { tone: 'orange', icon: 'flame', label: 'Trending Listing', prop: trending?.p, note: trending ? `${trending.v} views in the last 7 days` : 'No views in the last 7 days' },
      { tone: 'green', icon: 'trend', label: 'Biggest Traffic Growth', prop: growth?.p, note: growth ? `+${growth.v} views vs previous 7 days` : 'No week-over-week growth yet' },
      { tone: 'gold', icon: 'star', label: 'Most Saved Property', prop: mostSaved?.p, note: mostSaved ? `${mostSaved.v} saves` : 'No saves yet' },
      { tone: 'red', icon: 'alert', label: 'High Views, Low Conversion', prop: lowConv?.p, note: lowConv ? `${lowConv.p.engagement.views} views · ${lowConv.p.engagement.offers + lowConv.p.engagement.conversations} conversations/offers` : 'No listing has 20+ views yet' },
      { tone: 'purple', icon: 'box', label: 'Most Buy Box Matches', prop: mostMatches?.p, note: mostMatches ? `${mostMatches.v} matching Buy Boxes` : 'No Buy Box matches yet' },
    ]
  }, [enriched])

  const focusOptions = useMemo(() => [...enriched].sort((a, b) => b.engagement.views - a.engagement.views).slice(0, 100), [enriched])

  const cities = useMemo(() => {
    const set = new Set(enriched.map((p) => p.location?.address?.city).filter(Boolean))
    return [...set].sort()
  }, [enriched])

  const propertyTypes = useMemo(() => {
    const set = new Set(enriched.map((p) => p.propertyTypeName).filter((t) => t && t !== '—'))
    return [...set].sort()
  }, [enriched])

  const sellers = useMemo(() => {
    const map = new Map()
    enriched.forEach((p) => { if (p.owner) map.set(String(p.owner._id), p.owner) })
    return [...map.values()]
  }, [enriched])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = enriched.filter((p) => {
      if (q) {
        const hay = [p.title, p._id, p.owner?.name, addressLine(p), cityState(p)].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (filters.city !== 'all' && p.location?.address?.city !== filters.city) return false
      if (filters.seller !== 'all' && String(p.owner?._id) !== filters.seller) return false
      if (filters.status !== 'all' && p.displayStatus !== filters.status) return false
      if (filters.featured === 'yes' && !p.featured) return false
      if (filters.featured === 'no' && p.featured) return false
      if (filters.propertyType !== 'all' && p.propertyTypeName !== filters.propertyType) return false
      if (filters.hasMatches === 'yes' && !(p.engagement.matches > 0)) return false
      if (filters.hasOffers === 'yes' && !(p.engagement.offers > 0)) return false
      if (filters.hasMessages === 'yes' && !((p.engagement.conversations || 0) > 0 || (p.engagement.leads || 0) > 0)) return false
      if (filters.minViews && p.engagement.views < Number(filters.minViews)) return false
      if (filters.maxViews && p.engagement.views > Number(filters.maxViews)) return false

      if (activeKpi === 'matches' && !(p.engagement.matches > 0)) return false
      if (activeKpi === 'saves' && !(p.engagement.saves > 0)) return false
      if (activeKpi === 'leads' && !(p.engagement.leads > 0 || p.engagement.offers > 0)) return false
      if (activeKpi === 'unique' && !(p.engagement.unique > 0 || p.engagement.views > 0)) return false
      if (activeKpi === 'views' && !(p.engagement.views > 0)) return false

      return true
    })

    if (activeKpi === 'views') list = [...list].sort((a, b) => (b.engagement.views || 0) - (a.engagement.views || 0))
    else if (activeKpi === 'unique') list = [...list].sort((a, b) => (b.engagement.unique || 0) - (a.engagement.unique || 0))
    else if (activeKpi === 'matches') list = [...list].sort((a, b) => (b.engagement.matches || 0) - (a.engagement.matches || 0))
    else if (activeKpi === 'saves') list = [...list].sort((a, b) => (b.engagement.saves || 0) - (a.engagement.saves || 0))
    else if (activeKpi === 'leads') list = [...list].sort((a, b) => ((b.engagement.leads || 0) + (b.engagement.offers || 0)) - ((a.engagement.leads || 0) + (a.engagement.offers || 0)))
    else if (activeKpi === 'time') list = [...list].sort((a, b) => (b.engagement.views || 0) - (a.engagement.views || 0))

    return list
  }, [enriched, search, filters, activeKpi])

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize) || 1)
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => { setPage(1) }, [search, filters, pageSize, activeKpi])
  useEffect(() => { if (page > pages) setPage(pages) }, [page, pages])

  const patchPropertyCache = (propertyId, patch) => {
    const id = String(propertyId)
    const apply = (old) => {
      if (!old?.data || !Array.isArray(old.data)) return old
      return { ...old, data: old.data.map((p) => (String(p._id) === id ? { ...p, ...patch } : p)) }
    }
    queryClient.setQueriesData({ queryKey: ['admin', 'views'] }, apply)
    queryClient.setQueriesData({ queryKey: ['admin', 'properties'] }, apply)
    setPropertyMeta(propertyId, {
      featured: patch.featured,
      adminStatus: patch.adminStatus === 'ok' ? null : patch.adminStatus,
    })
    setMetaTick((t) => t + 1)
  }

  const applyPropertyPatch = async (list, payload, successMsg) => {
    const items = Array.isArray(list) ? list : [list]
    try {
      await Promise.all(
        items.map(async (p) => {
          const res = await updatePropertyMutation.mutateAsync({ propertyId: p._id, ...payload })
          patchPropertyCache(p._id, res?.data || payload)
        })
      )
      showToast(successMsg)
      setSelected(new Set())
    } catch (e) {
      showToast(e?.message || 'Could not update listing')
    }
  }

  const bulkPatch = (eligible, payload, verb, question) => {
    const list = selectedList.filter(eligible)
    if (!list.length) { showToast(`None of the selected listings can be ${verb.toLowerCase()}`); return }
    const skipped = selectedList.length - list.length
    const note = skipped ? ` ${skipped} other selected listing${skipped === 1 ? ' is' : 's are'} not eligible and will be left as is.` : ''
    if (!window.confirm(`${question} ${list.length} listing${list.length === 1 ? '' : 's'}?${note}`)) return
    applyPropertyPatch(list, payload, `${verb} ${list.length} listing${list.length === 1 ? '' : 's'}`)
  }

  const setFilter = (k, v) => setFilters((f) => ({ ...f, [k]: v }))

  const scrollTop = () => {
    window.setTimeout(() => document.getElementById('pv-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30)
  }

  const focusProperty = (p, scroll = true) => {
    setFocusId(p ? p._id : null)
    setPickedViewers(new Set())
    if (scroll) scrollTop()
  }

  const openWho = (tab = 'viewers') => {
    if (!drawer) return
    setModalTab(tab)
    setVSearch(''); setVVisitor('all'); setVAction('all'); setVInterest('all'); setVContact('all'); setVRange('all'); setVSort('recent')
    setPickedViewers(new Set())
    setModalOpen(true)
  }

  // Clicking a listing row selects it (the analytics above follow it) and opens the Who Viewed modal.
  const openRow = (p) => {
    setFocusId(p._id)
    setModalTab("viewers")
    setVSearch(""); setVVisitor("all"); setVAction("all"); setVInterest("all"); setVContact("all"); setVRange("all"); setVSort("recent")
    setPickedViewers(new Set())
    setModalOpen(true)
  }

  const handleAction = (actionId, property) => {
    switch (actionId) {
      case 'view':
        window.open(publicPropertyUrl(config.weburl, property._id), '_blank', 'noopener,noreferrer')
        break
      case 'edit':
        navigate(`/admin/properties?highlight=${property._id}`)
        break
      case 'seller':
        if (property.owner?._id) navigate(`/admin/users/${property.owner._id}`)
        else showToast('No seller linked')
        break
      case 'analytics':
        navigate(`/admin/properties/${property._id}/insights`)
        break
      case 'feature':
        applyPropertyPatch(property, { featured: !property.featured }, property.featured ? 'Unfeatured' : 'Featured')
        break
      case 'link':
        navigator.clipboard?.writeText(publicPropertyUrl(config.weburl, property._id))
        showToast('Link copied')
        break
      case 'pause':
        if (canUnpause(property)) applyPropertyPatch(property, { adminStatus: 'ok' }, 'Listing unpaused')
        else if (canPause(property)) applyPropertyPatch(property, { adminStatus: 'paused' }, 'Listing paused')
        else showToast('Only live or paused listings can be changed here. Review it in Properties or the Pending Queue.')
        break
      case 'delete':
        if (!window.confirm(`Delete “${property.title || 'this listing'}”? This cannot be undone.`)) break
        deletePropertyMutation
          .mutateAsync(property._id)
          .then(() => {
            queryClient.setQueriesData({ queryKey: ['admin', 'views'] }, (old) => {
              if (!old?.data) return old
              return { ...old, data: old.data.filter((p) => String(p._id) !== String(property._id)) }
            })
            if (focusId && String(focusId) === String(property._id)) { setFocusId(null); setModalOpen(false) }
            showToast('Listing deleted')
          })
          .catch((e) => showToast(e?.message || 'Could not delete'))
        break
      default:
        break
    }
  }

  const perUser = activityData?.data?.perUser || {}
  const activity = activityData?.data?.activity || []

  const viewers = useMemo(() => {
    const list = Array.isArray(viewersRaw) ? viewersRaw : []
    return list.map((v) => {
      const user = v.user || null
      const userId = user?._id || v.userId || null
      const isAnon = !userId
      const rawId = String(v.visitorId || v._id || '').replace('anon:', '').replace('unknown', '')
      const pu = userId ? perUser[String(userId)] : null
      return {
        ...v,
        user,
        userId: userId ? String(userId) : null,
        isAnon,
        name: user?.name || (isAnon ? 'Anonymous visitor' : 'Unknown user'),
        email: user?.email || '',
        phone: user?.phone || '',
        anonLabel: isAnon ? (rawId ? `Visitor_${rawId.slice(0, 6)}` : 'Browser not identified') : '',
        viewCount: v.viewCount || 0,
        score: v.interestScore ?? 0,
        msgCount: pu ? pu.messages : (v.messaged ? 1 : 0),
        offerCount: pu ? pu.offers : (v.offered ? 1 : 0),
      }
    }).sort((a, b) => b.score - a.score || new Date(b.lastViewedAt || 0) - new Date(a.lastViewedAt || 0))
  }, [viewersRaw, perUser])

  const viewersShown = useMemo(() => {
    const q = vSearch.trim().toLowerCase()
    const now = Date.now()
    const cutoff = { today: 86400000, '7d': 7 * 86400000, '30d': 30 * 86400000 }[vRange]
    const list = viewers.filter((v) => {
      if (q && ![v.name, v.email, v.phone, v.anonLabel].join(' ').toLowerCase().includes(q)) return false
      if (vVisitor === 'registered' && v.isAnon) return false
      if (vVisitor === 'anonymous' && !v.isAnon) return false
      if (vAction === 'saved' && !v.saved) return false
      if (vAction === 'messaged' && !v.messaged) return false
      if (vAction === 'offered' && !v.offered) return false
      if (vAction === 'match' && !v.buyBoxMatch) return false
      if (vInterest === 'high' && v.score < 70) return false
      if (vInterest === 'medium' && (v.score < 40 || v.score >= 70)) return false
      if (vInterest === 'low' && v.score >= 40) return false
      if (vContact === 'email' && !v.email) return false
      if (vContact === 'phone' && !v.phone) return false
      if (vContact === 'none' && (v.email || v.phone)) return false
      if (cutoff && !(v.lastViewedAt && now - new Date(v.lastViewedAt).getTime() <= cutoff)) return false
      return true
    })
    const sorters = {
      recent: (a, b) => new Date(b.lastViewedAt || 0) - new Date(a.lastViewedAt || 0),
      interest: (a, b) => b.score - a.score,
      visits: (a, b) => b.viewCount - a.viewCount,
      name: (a, b) => a.name.localeCompare(b.name),
    }
    return [...list].sort(sorters[vSort] || sorters.recent)
  }, [viewers, vSearch, vVisitor, vAction, vInterest, vContact, vRange, vSort])

  const filtersActive = vSearch || vVisitor !== 'all' || vAction !== 'all' || vInterest !== 'all' || vContact !== 'all' || vRange !== 'all'
  const resetFilters = () => { setVSearch(''); setVVisitor('all'); setVAction('all'); setVInterest('all'); setVContact('all'); setVRange('all'); setVSort('recent') }

  const trackedVisits = viewers.reduce((s, v) => s + (v.viewCount || 0), 0)

  const selectable = viewersShown.filter((v) => v.userId)
  const allPicked = selectable.length > 0 && selectable.every((v) => pickedViewers.has(v.userId))
  const pickedList = viewers.filter((v) => v.userId && pickedViewers.has(v.userId))
  const togglePick = (id) => setPickedViewers((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
  const toggleAllPicked = (checked) => setPickedViewers((prev) => {
    const next = new Set(prev)
    selectable.forEach((v) => (checked ? next.add(v.userId) : next.delete(v.userId)))
    return next
  })

  const toUsers = (list) => list.map((v) => ({ id: v.userId, name: v.name }))

  const sendContact = async ({ subject, message }) => {
    if (!compose) return
    setSending(true)
    try {
      const body = { userIds: compose.users.map((u) => u.id), message, anyUser: true }
      if (compose.kind === 'email') body.subject = subject
      const res = await apiCall(compose.kind === 'email' ? '/admin/buyboxes/email' : '/admin/buyboxes/sms', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      showToast(res?.message || 'Sent')
      setCompose(null)
      setPickedViewers(new Set())
    } catch (e) {
      showToast(e?.message || 'Could not send')
    } finally {
      setSending(false)
    }
  }

  const addToLeads = async () => {
    try {
      const res = await apiCall('/admin/views/leads', {
        method: 'POST',
        body: JSON.stringify({ userIds: pickedList.map((v) => v.userId), propertyId: focusId }),
      })
      showToast(res?.message || 'Added to leads')
      setPickedViewers(new Set())
    } catch (e) {
      showToast(e?.message || 'Could not add to leads')
    }
  }

  const exportViewers = (list) => {
    const rows = [['Name', 'Email', 'Phone', 'Visits', 'Last visit', 'Saved', 'Messages', 'Offers', 'Interest']].concat(
      list.map((v) => [v.name, v.email, v.phone, v.viewCount, v.lastViewedAt ? formatDate(v.lastViewedAt, true) : '', v.saved ? 'Yes' : 'No', v.msgCount, v.offerCount, v.isAnon ? '' : v.score])
    )
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `property-viewers-${Date.now()}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exported ${list.length} viewer${list.length === 1 ? '' : 's'}`)
  }

  const selectedList = useMemo(() => enriched.filter((p) => selected.has(p._id)), [enriched, selected])

  const exportSelected = (list) => {
    const rows = [
      ['ID', 'Title', 'City', 'Seller', 'Views', 'Saves', 'Offers', 'Status'].join(','),
      ...list.map((p) => [
        p._id,
        `"${(p.title || '').replace(/"/g, '""')}"`,
        `"${(p.cityState || '').replace(/"/g, '""')}"`,
        `"${(p.owner?.name || '').replace(/"/g, '""')}"`,
        p.engagement?.views ?? 0,
        p.engagement?.saves ?? 0,
        p.engagement?.offers ?? 0,
        p.displayStatus,
      ].join(',')),
    ].join('\n')
    const blob = new Blob([rows], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `property-views-${Date.now()}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exported ${list.length} listing${list.length === 1 ? '' : 's'}`)
  }

  const dateRange = `${weekLabels()[0]} – ${weekLabels()[6]}, ${new Date().getFullYear()}`

  const kpis = [
    { id: 'views', tone: 'teal', icon: 'views', label: 'Total Views', value: kpiVals.views, hint: 'Showing properties ranked by views' },
    { id: 'unique', tone: 'green', icon: 'users', label: 'Unique Visitors', value: kpiVals.unique, hint: 'Showing properties ranked by unique visitors' },
    { id: 'time', tone: 'purple', icon: 'clock', label: 'Avg. Time on Listing', value: kpiVals.avgTime, hint: 'Showing high-engagement listings' },
    { id: 'matches', tone: 'orange', icon: 'box', label: 'Buy Box Matches', value: kpiVals.matches, hint: 'Filtered to listings with buy box matches' },
    { id: 'saves', tone: 'gold', icon: 'heart', label: 'Saved Properties', value: kpiVals.saves, hint: 'Filtered to listings with saves' },
    { id: 'leads', tone: 'red', icon: 'chat', label: 'Contact Requests / Leads', value: kpiVals.leads, hint: 'Filtered to listings with leads or offers' },
  ]

  const onKpiClick = (kpi) => {
    const next = activeKpi === kpi.id ? null : kpi.id
    setActiveKpi(next)
    setPage(1)
    if (next) {
      showToast(kpi.hint)
      window.setTimeout(() => {
        document.getElementById('pv-listings-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 50)
    } else {
      showToast('Filter cleared')
    }
  }

  const funnel = [
    { label: 'Property Views', value: Number(kpiVals.views) || 0, color: '#15803D' },
    { label: 'Unique Visitors', value: Number(kpiVals.unique) || 0, color: '#4CAF50' },
    { label: 'Buy Box Matches', value: Number(kpiVals.matches) || 0, color: '#C0902E' },
    { label: 'Messages / Leads', value: Number(kpiVals.leads) || 0, color: '#E8CE9A' },
  ]
  const funnelBase = funnel[0].value

  const chartData = {
    labels: series.labels,
    datasets: [{
      label: 'Views',
      data: series.views,
      borderColor: '#15803D',
      backgroundColor: '#15803D',
      tension: 0.35,
      borderWidth: 2,
      pointRadius: 3,
      pointBackgroundColor: '#15803D',
      pointHoverRadius: 5,
    }],
  }
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: true, position: 'bottom', labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 8, padding: 14, color: '#374151', font: { size: 11, weight: '600' } } },
      tooltip: { backgroundColor: '#2F4050', padding: 10, cornerRadius: 8, displayColors: false },
    },
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { color: '#6B7280', font: { size: 10.5 } } },
      y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' }, border: { display: false }, ticks: { display: false, precision: 0 } },
    },
  }

  const from = filtered.length === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, filtered.length)

  const topViewers = viewers.slice(0, 4)
  const stats = liveStats || {}
  const modalKpis = [
    { tone: 'teal', icon: 'views', value: stats.totalViews ?? viewerSummary?.totalViews ?? drawer?.engagement?.views ?? 0, label: 'Total Views' },
    { tone: 'green', icon: 'users', value: stats.uniqueViewers ?? viewerSummary?.uniqueVisitors ?? 0, label: 'Unique Visitors' },
    { tone: 'gold', icon: 'heart', value: stats.saves ?? drawer?.engagement?.saves ?? 0, label: 'Saved / Watchlist' },
    { tone: 'purple', icon: 'chat', value: stats.questions ?? 0, label: 'Messages' },
    { tone: 'amber', icon: 'tag', value: stats.offers ?? drawer?.engagement?.offers ?? 0, label: 'Offers' },
  ]
  const conversion = drawer && kpiVals.views ? `${Math.round(((stats.offers ?? drawer.engagement.offers ?? 0) / kpiVals.views) * 1000) / 10}%` : '0%'

  const timelineGroups = useMemo(() => {
    const groups = []
    activity.forEach((a) => {
      const key = new Date(a.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
      let g = groups[groups.length - 1]
      if (!g || g.key !== key) { g = { key, items: [] }; groups.push(g) }
      g.items.push(a)
    })
    return groups
  }, [activity])

  const TL = {
    view: { icon: 'views', tone: 'teal', text: 'viewed this listing' },
    save: { icon: 'heart', tone: 'gold', text: 'saved this listing' },
    message: { icon: 'chat', tone: 'purple', text: 'sent a message' },
    offer: { icon: 'tag', tone: 'amber', text: 'made an offer inquiry' },
  }

  const renderContactBtns = (v) => (
    <span className="pv-cbtns">
      {v.phone
        ? <a className="pv-cbtn" href={`tel:${v.phone}`} title={`Call ${v.phone}`} aria-label="Call"><Icon name="phone" size={16} /></a>
        : <button type="button" className="pv-cbtn" disabled aria-label="No phone"><Icon name="phone" size={16} /></button>}
      <button type="button" className="pv-cbtn" disabled={!v.userId || !v.email} title={v.email ? 'Send email' : 'No email'} aria-label="Email" onClick={() => openEmailApp(v.email)}><Icon name="mail" size={16} /></button>
      <button type="button" className="pv-cbtn" disabled={!v.userId} title="Open chat" aria-label="Message" onClick={() => navigate(`/admin/chats?user=${v.userId}`)}><Icon name="chat" size={16} /></button>
    </span>
  )

  return (
    <div className="um pv" id="pv-top">
      <header className="um-head">
        <div>
          <h2>Property Views / Analytics</h2>
          <p>Track performance, buyer activity, and engagement across all listings.</p>
        </div>
        <div className="um-head-actions pv-head-actions">
          <Select className="pv-focus" value={focusId || ''} onChange={(e) => focusProperty(enriched.find((p) => p._id === e.target.value) || null, false)} aria-label="Property in focus">
            <option value="">All listings</option>
            {focusOptions.map((p) => <option key={p._id} value={p._id}>{p.title || p.address || 'Untitled'}</option>)}
          </Select>
          <span className="pv-pill pv-pill-static">
            <Icon name="calendar" size={15} /> {dateRange}
          </span>
          <button type="button" className="pv-pill" onClick={() => refetch()}>
            <Icon name="refresh" size={15} /> Refresh
          </button>
          <button
            type="button"
            className="pv-pill"
            onClick={() => {
              const rows = [['Title', 'Seller', 'Views', 'Saves', 'Matches', 'Offers', 'Heat', 'Status'], ...filtered.map((p) => [p.title, p.owner?.name, p.engagement.views, p.engagement.saves, p.engagement.matches, p.engagement.offers, p.heat, p.displayStatus])]
              const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
              const blob = new Blob([csv], { type: 'text/csv' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = 'property-views.csv'
              a.click()
              URL.revokeObjectURL(url)
              showToast('Exported analytics CSV')
            }}
          >
            <Icon name="download" size={15} /> Export
          </button>
        </div>
      </header>

      {/* Property header card */}
      <section className="pv-card pv-prop">
        {drawer ? (
          <>
            <div className="pv-prop-img">
              <ImageWithPlaceholder src={drawer.image || propertyImage(drawer)} width={154} height={104} radius="12px" />
            </div>
            <div className="pv-prop-main">
              <div className="pv-prop-title">
                <h3>{drawer.title || drawer.address}</h3>
                <span className={`pv-status ${drawer.displayStatus}`}>{cap(drawer.displayStatus)}</span>
              </div>
              <div className="pv-meta">
                <div className="pv-meta-i"><span className="pv-meta-ic"><Icon name="home" size={22} /></span><div><strong>{drawer.propertyTypeName}</strong><span>Property Type</span></div></div>
                <div className="pv-meta-i"><span className="pv-meta-ic"><Icon name="bed" size={22} /></span><div><strong>{drawer.bedrooms ?? '—'} / {drawer.bathrooms ?? '—'}</strong><span>Beds / Baths</span></div></div>
                <div className="pv-meta-i"><span className="pv-meta-ic"><Icon name="tag" size={22} /></span><div><strong>{formatMoney(drawer.price)}</strong><span>Price</span></div></div>
                <div className="pv-meta-i"><span className="pv-meta-ic"><Icon name="calendar" size={22} /></span><div><strong>{formatDate(drawer.createdAt)}</strong><span>Listed</span></div></div>
              </div>
            </div>
            <div className="pv-prop-actions">
              <button type="button" className="pv-gold" onClick={() => handleAction('edit', drawer)}><Icon name="edit" size={16} /> Edit Property</button>
              <button type="button" className="pv-pill pv-pill-lg" onClick={() => handleAction('view', drawer)}><Icon name="external" size={16} /> View Public Listing</button>
              <div className="um-actions-wrap" {...menuWrap('head')}>
                <button type="button" className={`pv-more${menuId === 'head' ? ' open' : ''}`} aria-label="More actions" onClick={() => setMenuId(menuId === 'head' ? null : 'head')}><Icon name="more" size={18} /></button>
                {menuId === 'head' && (
                  <div className="um-menu">
                    {MENU.map((item) => (
                      <button key={item.id} type="button" className={item.danger ? 'danger' : ''} onClick={() => { setMenuId(null); handleAction(item.id, drawer) }}>{item.label}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="pv-prop-img"><span className="pv-prop-ph"><Icon name="building" size={44} /></span></div>
            <div className="pv-prop-main">
              <div className="pv-prop-title">
                <h3>All listings</h3>
                <span className="pv-status active">Marketplace</span>
              </div>
              <div className="pv-meta">
                <div className="pv-meta-i"><span className="pv-meta-ic"><Icon name="home" size={22} /></span><div><strong>{(meta.count ?? enriched.length).toLocaleString()}</strong><span>Listings with views</span></div></div>
                <div className="pv-meta-i"><span className="pv-meta-ic"><Icon name="views" size={22} /></span><div><strong>{enriched.filter((p) => p.displayStatus === 'active').length.toLocaleString()}</strong><span>Active</span></div></div>
                <div className="pv-meta-i"><span className="pv-meta-ic"><Icon name="star" size={22} /></span><div><strong>{enriched.filter((p) => p.featured).length.toLocaleString()}</strong><span>Featured</span></div></div>
                <div className="pv-meta-i"><span className="pv-meta-ic"><Icon name="pause" size={22} /></span><div><strong>{enriched.filter((p) => p.displayStatus === 'paused').length.toLocaleString()}</strong><span>Paused</span></div></div>
              </div>
            </div>
            <div className="pv-prop-actions">
              <Select className="pv-focus pv-focus-lg" value="" placeholder="Choose a property…" onChange={(e) => focusProperty(enriched.find((p) => p._id === e.target.value) || null, false)} aria-label="Choose a property">
                <option value="">Choose a property…</option>
                {focusOptions.map((p) => <option key={p._id} value={p._id}>{p.title || p.address || 'Untitled'}</option>)}
              </Select>
            </div>
          </>
        )}
      </section>

      {/* KPI tiles */}
      <div className="pv-kpis">
        {kpis.map((k) => (
          <button key={k.id} type="button" className={`pv-kpi t-${k.tone}${activeKpi === k.id ? ' is-active' : ''}`} onClick={() => onKpiClick(k)} title={k.hint} aria-pressed={activeKpi === k.id}>
            <span className="pv-kpi-ic"><Icon name={k.icon} size={22} /></span>
            <span className="pv-kpi-body">
              <span className="pv-kpi-label">{k.label}</span>
              <span className="pv-kpi-value">{isLoading ? '…' : (k.value == null || k.value === '' ? 'N/A' : Number.isFinite(Number(k.value)) && typeof k.value !== 'string' ? Number(k.value).toLocaleString() : k.value)}</span>
            </span>
          </button>
        ))}
      </div>

      {/* Funnel / Views over time / Traffic sources */}
      <div className="pv-trio">
        <section className="pv-card pv-funnel">
          <div className="pv-h"><span className="pv-h-ic gold"><Icon name="funnel" size={22} /></span><h3>Conversion Funnel</h3></div>
          <div className="pv-funnel-rows">
            {funnel.map((f, i) => (
              <div className="pv-funnel-row" key={f.label}>
                <span className="pv-funnel-lbl">{f.label}</span>
                <span className="pv-bar"><i style={{ width: `${Math.min(100, i === 0 ? (f.value > 0 ? 100 : 0) : pct(f.value, funnelBase))}%`, background: f.color, minWidth: f.value > 0 ? 14 : 0 }} /></span>
                <span className="pv-funnel-val"><b>{f.value.toLocaleString()}</b> <em>({i === 0 ? (f.value > 0 ? '100' : '0') : pct(f.value, funnelBase)}%)</em></span>
              </div>
            ))}
          </div>
        </section>

        <section className="pv-card pv-time">
          <div className="pv-h">
            <span className="pv-h-ic green"><Icon name="bars" size={22} /></span>
            <div><h3>Views Over Time</h3><p>{focusId ? 'Last 7 days listing traffic' : 'Last 7 days marketplace traffic'}</p></div>
          </div>
          <div className="pv-chart"><Line data={chartData} options={chartOptions} /></div>
        </section>

        <section className="pv-card pv-sources">
          <div className="pv-h"><span className="pv-h-ic green"><Icon name="share" size={22} /></span><h3>Traffic Sources</h3></div>
          {sources.total > 0 ? (
            <div className="pv-sources-body">
              <div className="pv-donut"><Donut rows={sources.rows} total={sources.total} /></div>
              <ul className="pv-legend">
                {sources.rows.map((r) => (
                  <li key={r.source}><i style={{ background: r.color }} /><span>{r.label}</span><b>{r.pct}%</b></li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="pv-empty-sm">No tracked traffic sources yet</div>
          )}
        </section>
      </div>

      {/* Smart insights */}
      <section className="pv-card pv-insights">
        <div className="pv-h"><span className="pv-h-ic gold"><Icon name="spark" size={24} /></span><div><h3>Smart Insights</h3><p>Listings that need attention right now</p></div></div>
        <div className="pv-insight-grid">
          {insights.map((ins) => (
            <button
              key={ins.label}
              type="button"
              className={`pv-insight t-${ins.tone}`}
              onClick={() => ins.prop && focusProperty(ins.prop)}
              disabled={!ins.prop}
            >
              <span className="pv-insight-ic"><Icon name={ins.icon} size={22} /></span>
              <span className="pv-insight-body">
                <span className="label">{ins.label}</span>
                {ins.prop?.title && <strong>{ins.prop.title}</strong>}
                <em>{ins.note}</em>
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Who viewed + quick actions */}
      <div className="pv-duo">
        <section className="pv-card pv-who">
          <div className="pv-h pv-h-split">
            <div className="pv-h-l"><span className="pv-h-ic green"><Icon name="users" size={24} /></span><div><h3>Who Viewed This Property</h3><p>Buyers who viewed this listing</p></div></div>
            {drawer && <button type="button" className="pv-viewall" onClick={() => openWho('viewers')}>View All <Icon name="arrow" size={16} /></button>}
          </div>
          {!drawer ? (
            <div className="pv-empty-sm">Choose a property to see the buyers who viewed it.</div>
          ) : viewersLoading ? (
            <div className="pv-empty-sm">Loading viewers…</div>
          ) : topViewers.length === 0 ? (
            <div className="pv-empty-sm">No identified viewers yet. People who view, save or message about this listing appear here.</div>
          ) : (
            <div className="pv-who-list">
              {topViewers.map((v, i) => (
                <div className="pv-who-row" key={v._id || i}>
                  <PvAvatar src={v.user?.imgUrl} name={v.name} anon={v.isAnon} size={42} />
                  <div className="pv-who-name"><strong>{v.name}</strong><span>{v.isAnon ? v.anonLabel : v.email}</span></div>
                  <span className="pv-chip-o"><Icon name="views" size={16} /> Visited {v.viewCount}x</span>
                  <span className={`pv-chip-o ${v.saved ? 'green' : 'muted'}`}><Icon name="heart" size={15} /> {v.saved ? 'Saved' : 'No Save'}</span>
                  <span className={`pv-chip-o ${v.buyBoxMatch ? 'green' : 'muted'}`}>
                    <Icon name={v.hasBuyBox ? (v.buyBoxMatch ? 'trend' : 'trend') : 'views'} size={15} /> {v.hasBuyBox ? (v.buyBoxMatch ? 'Matches' : 'No Match') : 'No Buy Box'}
                  </span>
                  {renderContactBtns(v)}
                  <button type="button" className="pv-dots" disabled={!v.userId} aria-label="Open profile" title="Open profile" onClick={() => navigate(`/admin/users/${v.userId}`)}><Icon name="more" size={18} /></button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="pv-card pv-quick">
          <div className="pv-h"><span className="pv-h-ic gold"><Icon name="bolt" size={24} /></span><h3>Quick Actions</h3></div>
          {drawer ? (
            <div className="pv-quick-list">
              <button type="button" onClick={() => handleAction('edit', drawer)}><Icon name="edit" size={19} /> Edit Property</button>
              <button type="button" onClick={() => handleAction('feature', drawer)}><Icon name="star" size={19} /> {drawer.featured ? 'Unfeature This Property' : 'Feature This Property'}</button>
              <button type="button" onClick={() => handleAction('pause', drawer)}><Icon name="pause" size={19} /> {drawer.displayStatus === 'paused' ? 'Unpause Listing' : 'Pause Listing'}</button>
              <button type="button" onClick={() => handleAction('link', drawer)}><Icon name="link" size={19} /> Copy Public Link</button>
            </div>
          ) : (
            <div className="pv-empty-sm">Choose a property to use quick actions.</div>
          )}
        </section>
      </div>

      {/* All listings table (filters, selection, bulk actions) */}
      <div className="pv-table-head">
        <h3>All Listings</h3>
        <p>Select a row to focus the analytics above on that listing.</p>
      </div>

      <div className="um-toolbar">
        <div className="um-search">
          <Icon name="search" size={15} />
          <input type="search" placeholder="Search address, ID, or seller…" aria-label="Search address, ID, or seller" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {activeKpi && (
          <button type="button" className="um-btn sm" onClick={() => { setActiveKpi(null); showToast('Filter cleared') }}>
            Clear: {kpis.find((k) => k.id === activeKpi)?.label}
          </button>
        )}
        <div className="um-filters">
          <Select className="um-select" value={filters.city} onChange={(e) => setFilter('city', e.target.value)}>
            <option value="all">All Cities</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select className="um-select" value={filters.seller} onChange={(e) => setFilter('seller', e.target.value)}>
            <option value="all">All Sellers</option>
            {sellers.map((s) => <option key={s._id} value={s._id}>{s.name || s.email}</option>)}
          </Select>
          <Select className="um-select" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="under_contract">Under Contract</option>
            <option value="sold">Sold</option>
            <option value="paused">Paused</option>
          </Select>
          <Select className="um-select" value={filters.featured} onChange={(e) => setFilter('featured', e.target.value)}>
            <option value="all">Featured</option>
            <option value="yes">Featured only</option>
            <option value="no">Not featured</option>
          </Select>
          <Select className="um-select" value={filters.propertyType} onChange={(e) => setFilter('propertyType', e.target.value)}>
            <option value="all">Property Type</option>
            {propertyTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
          <Select className="um-select" value={filters.hasMatches} onChange={(e) => setFilter('hasMatches', e.target.value)}>
            <option value="all">Has Matches</option>
            <option value="yes">With matches</option>
          </Select>
          <Select className="um-select" value={filters.hasOffers} onChange={(e) => setFilter('hasOffers', e.target.value)}>
            <option value="all">Has Offers</option>
            <option value="yes">With offers</option>
          </Select>
          <Select className="um-select" value={filters.hasMessages} onChange={(e) => setFilter('hasMessages', e.target.value)}>
            <option value="all">Has Messages</option>
            <option value="yes">With messages</option>
          </Select>
          <input className="um-select" style={{ width: 100 }} type="number" placeholder="Min views" aria-label="Min views" value={filters.minViews} onChange={(e) => setFilter('minViews', e.target.value)} />
          <input className="um-select" style={{ width: 100 }} type="number" placeholder="Max views" aria-label="Max views" value={filters.maxViews} onChange={(e) => setFilter('maxViews', e.target.value)} />
        </div>
      </div>

      {selected.size > 0 && (
        <div className="um-bulk pv-bulk" role="toolbar" aria-label="Bulk actions">
          <strong>{selected.size} selected</strong>
          <div className="um-bulk-actions">
            <button type="button" className="um-btn sm" onClick={() => applyPropertyPatch(selectedList, { featured: true }, `Featured ${selected.size} listing${selected.size === 1 ? '' : 's'}`)}>Feature</button>
            <button type="button" className="um-btn sm" onClick={() => bulkPatch(canPause, { adminStatus: 'paused' }, 'Paused', 'Pause')}>Pause</button>
            <button type="button" className="um-btn sm" onClick={() => bulkPatch(canUnpause, { adminStatus: 'ok' }, 'Unpaused', 'Unpause')}>Unpause</button>
            <button type="button" className="um-btn sm" onClick={() => {
              const links = selectedList.map((p) => publicPropertyUrl(config.weburl, p._id)).join('\n')
              navigator.clipboard?.writeText(links)
              showToast('Public links copied')
            }}>Copy Links</button>
            <button type="button" className="um-btn sm" onClick={() => exportSelected(selectedList)}>Export</button>
            <button type="button" className="um-btn sm" onClick={() => { if (selectedList[0]) focusProperty(selectedList[0]) }}>View Analytics</button>
            <button type="button" className="um-btn sm ghost" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        </div>
      )}

      <div className="um-table-card pv-table-card" id="pv-listings-table">
        <TableScroll className="pv-table-wrap">
          <table className="um-table pv-table">
            <thead>
              <tr>
                <th className="pv-col-check">
                  <input
                    type="checkbox"
                    className="um-check"
                    aria-label="Select all on this page"
                    checked={pageItems.length > 0 && pageItems.every((p) => selected.has(p._id))}
                    onChange={(e) => {
                      setSelected((prev) => {
                        const next = new Set(prev)
                        pageItems.forEach((p) => (e.target.checked ? next.add(p._id) : next.delete(p._id)))
                        return next
                      })
                    }}
                  />
                </th>
                <th className="pv-col-prop">Property</th>
                <th className="pv-col-seller">Seller</th>
                <th className="pv-col-heat" title={HEAT_FORMULA}>Heat</th>
                <th className="pv-col-num" title="Total page views">Views</th>
                <th className="pv-col-num" title="Distinct visitors with tracked identity">Visitors</th>
                <th className="pv-col-num">Saves</th>
                <th className="pv-col-num">Offers</th>
                <th className="pv-col-time">Avg Time</th>
                <th className="pv-col-date">Last Viewed</th>
                <th className="pv-col-status">Status</th>
                <th className="pv-col-menu" />
              </tr>
            </thead>
            <tbody>
              {isLoading && pageItems.length === 0 ? (
                <tr><td colSpan={12}><div className="um-skel" style={{ height: 40, margin: 8 }} /></td></tr>
              ) : error ? (
                <tr><td colSpan={12}><div className="um-empty">{error.message || 'Failed to load'}</div></td></tr>
              ) : pageItems.length === 0 ? (
                <tr><td colSpan={12}><div className="um-empty"><strong>No properties match</strong></div></td></tr>
              ) : (
                pageItems.map((p) => (
                  <tr
                    key={p._id}
                    className={`${selected.has(p._id) ? 'is-selected' : ''} ${focusId === p._id ? 'is-open' : ''}`}
                    onClick={() => openRow(p)}
                  >
                    <td className="pv-col-check" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="um-check"
                        aria-label={`Select ${p.title || p.address || "listing"}`}
                        checked={selected.has(p._id)}
                        onChange={() => setSelected((prev) => {
                          const next = new Set(prev)
                          if (next.has(p._id)) next.delete(p._id)
                          else next.add(p._id)
                          return next
                        })}
                      />
                    </td>
                    <td className="pv-col-prop">
                      <div className="pm-prop">
                        <div className="pm-thumb">{p.image ? <img src={p.image} alt="" /> : <span>🏠</span>}</div>
                        <div className="pm-prop-copy">
                          <strong>{p.title || 'Untitled'}</strong>
                          <span>{p.cityState || p.address}</span>
                        </div>
                      </div>
                    </td>
                    <td className="pv-col-seller">
                      {p.owner ? (
                        <div className="um-user-cell">
                          {p.owner.imgUrl ? (
                            <img className="um-avatar" src={p.owner.imgUrl} alt="" />
                          ) : (
                            <span className="um-avatar">{(p.owner.name || '?').charAt(0).toUpperCase()}</span>
                          )}
                          <div className="um-user-copy"><strong>{p.owner.name || '—'}</strong></div>
                        </div>
                      ) : '—'}
                    </td>
                    <td className="pv-col-heat">
                      <div className={`pv-heat${p.heat >= 75 ? ' hot' : p.heat >= 45 ? ' warm' : ''}`} style={{ '--pct': p.heat }}>{p.heat}</div>
                    </td>
                    <td className="pv-col-num"><span className="um-num">{Number(p.engagement.views).toLocaleString()}</span></td>
                    <td className="pv-col-num"><span className="um-num">{Number(p.engagement.unique).toLocaleString()}</span></td>
                    <td className="pv-col-num"><span className="um-num">{Number(p.engagement.saves).toLocaleString()}</span></td>
                    <td className="pv-col-num"><span className="um-num">{Number(p.engagement.offers).toLocaleString()}</span></td>
                    <td className="pv-col-time"><span className="um-muted">{p.engagement.avgTime}</span></td>
                    <td className="pv-col-date"><span className="um-muted">{p.engagement.lastViewedAt ? timeAgo(p.engagement.lastViewedAt) : 'Never'}</span></td>
                    <td className="pv-col-status"><span className={`pm-status ${p.displayStatus}`}>{String(p.displayStatus).replace(/_/g, ' ')}</span></td>
                    <td className="pv-col-menu" onClick={(e) => e.stopPropagation()}>
                      <div className="um-actions-wrap" {...menuWrap(p._id)}>
                        <button type="button" className={`um-more${menuId === p._id ? ' open' : ''}`} onClick={() => setMenuId(menuId === p._id ? null : p._id)}>⋮</button>
                        {menuId === p._id && (
                          <div className="um-menu">
                            {MENU.map((item) => (
                              <button key={item.id} type="button" className={item.danger ? 'danger' : ''} onClick={() => { setMenuId(null); handleAction(item.id, p) }}>
                                {item.label}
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
        </TableScroll>
        <div className="um-pager">
          <div className="um-pager-info">Showing {from}–{to} of {filtered.length.toLocaleString()}</div>
          <div className="um-pager-controls">
            <button type="button" className="um-page-btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>‹</button>
            <span className="um-muted">Page {page} of {pages}</span>
            <button type="button" className="um-page-btn" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>›</button>
          </div>
          <Select className="um-select" value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
            {[5, 8, 10, 25].map((n) => <option key={n} value={n}>{n} per page</option>)}
          </Select>
        </div>
      </div>

      {/* Who Viewed modal */}
      <Modal open={modalOpen && Boolean(drawer)} onClose={() => setModalOpen(false)} title="Who Viewed This Property" width={1440}>
        {drawer && (
          <div className="pv-m">
            <div className="pv-m-prop">
              <ImageWithPlaceholder src={drawer.image || propertyImage(drawer)} width={128} height={74} radius="8px" />
              <div className="pv-m-prop-t">
                <div className="pv-m-prop-row"><h4>{drawer.title || drawer.address}</h4><span className={`pv-status ${drawer.displayStatus}`}>{cap(drawer.displayStatus)}</span></div>
                <p>{[drawer.location?.address?.city, drawer.location?.address?.state].filter(Boolean).join(', ') || drawer.cityState}</p>
              </div>
              <button type="button" className="pv-gold pv-gold-sm" onClick={() => navigate(`/admin/properties/${drawer._id}/insights`)}>Open Full Insights <Icon name="external" size={16} /></button>
            </div>

            <div className="pv-tabs" role="tablist">
              {[
                { id: 'viewers', label: `Who Viewed (${viewers.length})`, icon: 'users' },
                { id: 'timeline', label: 'Activity Timeline', icon: 'clock' },
                { id: 'overview', label: 'Overview', icon: 'route' },
              ].map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={modalTab === t.id} className={modalTab === t.id ? 'active' : ''} onClick={() => setModalTab(t.id)}>
                  <Icon name={t.icon} size={20} /> {t.label}
                </button>
              ))}
            </div>

            {modalTab === 'overview' && (
              <div className="pv-overview">
                <div className="pv-overview-hero">
                  <ImageWithPlaceholder src={drawer.image || propertyImage(drawer)} width={132} height={96} radius="12px" />
                  <div>
                    <span className={`pv-status ${drawer.displayStatus}`}>{cap(drawer.displayStatus)}</span>
                    <div className="pm-price">{formatMoney(drawer.price)}</div>
                    <p className="um-muted" style={{ margin: 0 }}>{drawer.address}</p>
                  </div>
                </div>
                <div className="pv-mk pv-mk-ov">
                  {[
                    { tone: 'teal', icon: 'views', label: 'Total Views', value: stats.totalViews ?? drawer.engagement.views, tab: 'viewers' },
                    { tone: 'green', icon: 'users', label: 'Unique Visitors', value: stats.uniqueViewers ?? drawer.engagement.unique, tab: 'viewers' },
                    { tone: 'gold', icon: 'heart', label: 'Saved / Watchlist', value: stats.saves ?? drawer.engagement.saves, insight: 'saves' },
                    { tone: 'green', icon: 'box', label: 'Buy Box Matches', value: stats.matches ?? drawer.engagement.matches, insight: 'views' },
                    { tone: 'purple', icon: 'chat', label: 'Messages', value: stats.questions ?? drawer.engagement.conversations, insight: 'questions' },
                    { tone: 'amber', icon: 'tag', label: 'Offers', value: stats.offers ?? drawer.engagement.offers, insight: 'offers' },
                    { tone: 'gold', icon: 'share', label: 'Shares', value: stats.shares ?? drawer.engagement.shares ?? 0, insight: 'views' },
                  ].map((k) => (
                    <button
                      type="button"
                      key={k.label}
                      className={`pv-mk-i pv-mk-btn t-${k.tone}`}
                      title={`Open ${k.label}`}
                      onClick={() => {
                        if (k.tab) { setModalTab(k.tab); return }
                        if (k.insight) navigate(`/admin/properties/${drawer._id}/insights?tab=${k.insight}`)
                      }}
                    >
                      <span className="pv-mk-ic"><Icon name={k.icon} size={24} /></span>
                      <div><b>{insightsLoading && !liveStats ? '…' : Number(k.value || 0).toLocaleString()}</b><span>{k.label}</span></div>
                    </button>
                  ))}
                </div>
                <div className="um-kv">
                  <div className="um-kv-row"><span>Conversion</span><b>{conversion}</b></div>
                  <div className="um-kv-row"><span>Listing Type</span><b>{listingTypeLabel(drawer.listingType)}</b></div>
                  <div className="um-kv-row" title={HEAT_FORMULA}><span>Heat Score</span><b>{drawer.heat} / 100</b></div>
                  <div className="um-kv-row"><span>Listed</span><b>{formatDate(drawer.createdAt)}</b></div>
                </div>
                <p className="um-muted" style={{ fontSize: 11, margin: 0 }}>{HEAT_FORMULA}</p>
                {drawer.owner && (
                  <div className="pm-seller-card">
                    <Avatar src={drawer.owner.imgUrl} name={drawer.owner.name} size={40} />
                    <div className="um-user-copy">
                      <strong>{drawer.owner.name || 'Seller'}</strong>
                      <span>{drawer.owner.email}{drawer.owner.phone ? ` · ${formatPhone(drawer.owner.phone)}` : ''}</span>
                    </div>
                    <ActionButton size="sm" onClick={() => navigate(`/admin/users/${drawer.owner._id}`)}>Profile</ActionButton>
                  </div>
                )}
                <div className="pv-quick-grid">
                  <ActionButton onClick={() => handleAction('view', drawer)}>View Listing</ActionButton>
                  <ActionButton onClick={() => handleAction('analytics', drawer)}>Full Analytics</ActionButton>
                  <ActionButton onClick={() => handleAction('feature', drawer)}>Feature Listing</ActionButton>
                  <ActionButton onClick={() => handleAction('pause', drawer)}>Pause Listing</ActionButton>
                </div>
              </div>
            )}

            {modalTab !== 'overview' && (
              <>
                <div className="pv-mk">
                  {modalKpis.map((k) => (
                    <div className={`pv-mk-i t-${k.tone}`} key={k.label}>
                      <span className="pv-mk-ic"><Icon name={k.icon} size={24} /></span>
                      <div><b>{insightsLoading && !liveStats ? '…' : Number(k.value || 0).toLocaleString()}</b><span>{k.label}</span></div>
                    </div>
                  ))}
                </div>
                <p className="pv-info">
                  <Icon name="info" size={18} />
                  <span>
                    Total views counts every page view. Unique visitors are distinct people (logged-in users by account, anonymous visitors by browser).
                  </span>
                </p>
              </>
            )}

            {modalTab === 'viewers' && (
              <>
                <div className="pv-filters">
                  <label className="pv-fsearch">
                    <Icon name="search" size={19} />
                    <input type="search" placeholder="Search buyer, email, or phone..." aria-label="Search buyer, email, or phone" value={vSearch} onChange={(e) => setVSearch(e.target.value)} />
                  </label>
                  <Select className="pv-fsel" value={vVisitor} onChange={(e) => setVVisitor(e.target.value)} aria-label="Visitor type">
                    <option value="all">All Visitors</option>
                    <option value="registered">Registered</option>
                    <option value="anonymous">Anonymous</option>
                  </Select>
                  <Select className="pv-fsel" value={vAction} onChange={(e) => setVAction(e.target.value)} aria-label="Action">
                    <option value="all">All Actions</option>
                    <option value="saved">Saved</option>
                    <option value="messaged">Messaged</option>
                    <option value="offered">Made an offer</option>
                    <option value="match">Buy Box match</option>
                  </Select>
                  <Select className="pv-fsel" value={vInterest} onChange={(e) => setVInterest(e.target.value)} aria-label="Interest">
                    <option value="all">All Interest</option>
                    <option value="high">High (70+)</option>
                    <option value="medium">Medium (40-69)</option>
                    <option value="low">Low (under 40)</option>
                  </Select>
                  <Select className="pv-fsel" value={vContact} onChange={(e) => setVContact(e.target.value)} aria-label="Contact type">
                    <option value="all">All Contact Types</option>
                    <option value="email">Has email</option>
                    <option value="phone">Has phone</option>
                    <option value="none">No contact info</option>
                  </Select>
                  <span className="pv-fgap" />
                  <Select className="pv-fsel pv-fdate" value={vRange} onChange={(e) => setVRange(e.target.value)} aria-label="Date range">
                    <option value="all">Date Range</option>
                    <option value="today">Last 24 hours</option>
                    <option value="7d">Last 7 days</option>
                    <option value="30d">Last 30 days</option>
                  </Select>
                  <button type="button" className="pv-reset" onClick={resetFilters} disabled={!filtersActive && vSort === 'recent'}>Reset</button>
                </div>

                <div className="pv-bulkrow">
                  <label className="pv-selall">
                    <input type="checkbox" className="um-check" aria-label="Select all viewers" checked={allPicked} disabled={selectable.length === 0} onChange={(e) => toggleAllPicked(e.target.checked)} />
                    Select All ({pickedViewers.size})
                  </label>
                  <button type="button" className="pv-bbtn" disabled={pickedViewers.size === 0} onClick={() => setCompose({ kind: 'email', users: toUsers(pickedList) })}><Icon name="mail" size={18} /> Email</button>
                  <button type="button" className="pv-bbtn" disabled={pickedViewers.size === 0} onClick={() => setCompose({ kind: 'sms', users: toUsers(pickedList) })}><Icon name="sms" size={18} /> SMS</button>
                  <button type="button" className="pv-bbtn" disabled={pickedViewers.size !== 1} title={pickedViewers.size > 1 ? 'Select one buyer to open a chat' : undefined} onClick={() => pickedList[0] && navigate(`/admin/chats?user=${pickedList[0].userId}`)}><Icon name="chat" size={18} /> Message</button>
                  <button type="button" className="pv-bbtn" disabled={pickedViewers.size === 0} onClick={addToLeads}><Icon name="plusc" size={18} /> Add to Leads</button>
                  <div className="um-actions-wrap" {...menuWrap('bulk')}>
                    <button type="button" className="pv-bbtn pv-bbtn-dots" aria-label="More bulk actions" onClick={() => setMenuId(menuId === 'bulk' ? null : 'bulk')}><Icon name="more" size={18} /></button>
                    {menuId === 'bulk' && (
                      <div className="um-menu pv-bulk-menu">
                        <button type="button" onClick={() => { setMenuId(null); exportViewers(pickedList.length ? pickedList : viewersShown) }}>Export CSV ({pickedList.length || viewersShown.length})</button>
                        <button type="button" disabled={pickedList.every((v) => !v.email)} onClick={() => { setMenuId(null); navigator.clipboard?.writeText(pickedList.map((v) => v.email).filter(Boolean).join(', ')); showToast('Emails copied') }}>Copy selected emails</button>
                      </div>
                    )}
                  </div>
                  <span className="pv-fgap" />
                  <Select className="pv-sort" value={vSort} onChange={(e) => setVSort(e.target.value)} aria-label="Sort by">
                    <option value="recent">Sort by: Most Recent</option>
                    <option value="interest">Sort by: Highest Interest</option>
                    <option value="visits">Sort by: Most Visits</option>
                    <option value="name">Sort by: Name</option>
                  </Select>
                </div>

                {viewersLoading ? (
                  <div className="pv-empty-sm">Loading viewers…</div>
                ) : viewersShown.length === 0 ? (
                  <div className="pv-empty-sm">
                    <strong>{viewers.length === 0 ? 'No identified viewers yet' : 'No one matches these filters'}</strong>
                    {viewers.length === 0 ? 'People who view, save or message about this listing appear here.' : ''}
                  </div>
                ) : (
                  <div className="pv-vlist">
                    {viewersShown.map((v, i) => {
                      const hot = !v.isAnon && v.score >= 70
                      return (
                        <div className={`pv-vrow${hot ? ' hot' : ''}`} key={v._id || i}>
                          <span className="pv-vcheck">
                            <input type="checkbox" className="um-check" disabled={!v.userId} checked={v.userId ? pickedViewers.has(v.userId) : false} onChange={() => v.userId && togglePick(v.userId)} aria-label={`Select ${v.name}`} />
                          </span>
                          <div className="pv-vbuyer">
                            <PvAvatar src={v.user?.imgUrl} name={v.name} anon={v.isAnon} size={50} />
                            <div className="pv-vbuyer-copy">
                              <strong>
                                <span className="pv-vname">{v.name}</span>
                                <span className={`pv-reg ${v.isAnon ? 'anon' : 'reg'}`}>{v.isAnon ? 'Anonymous' : 'Registered'}</span>
                              </strong>
                              <span className="pv-vsub">{v.isAnon ? v.anonLabel : (v.email || v.phone || '')}</span>
                            </div>
                          </div>
                          <div className="pv-vcell"><label>Visits</label><b>{v.viewCount}</b></div>
                          <div className="pv-vcell pv-vlast"><label>Last Visit</label><span>{v.lastViewedAt ? formatDate(v.lastViewedAt, true) : '—'}</span></div>
                          <div className="pv-vcell pv-vacts">
                            <label>Actions</label>
                            {v.isAnon && !v.email && !v.phone ? (
                              <span className="pv-nocontact"><Icon name="info" size={18} /> No contact info</span>
                            ) : (
                              <span className="pv-achips">
                                {v.saved && <span className="pv-ach green"><Icon name="heart" size={14} /> Saved</span>}
                                {v.msgCount > 0 && <span className="pv-ach"><Icon name="chat" size={14} /> Message ({v.msgCount})</span>}
                                <span className="pv-ach"><Icon name="tag" size={14} /> Offer ({v.offerCount})</span>
                                {v.buyBoxMatch && <span className="pv-ach green"><Icon name="trend" size={14} /> Buy Box match</span>}
                              </span>
                            )}
                          </div>
                          <div className="pv-vcell pv-vint">
                            <label>Interest</label>
                            {v.isAnon ? <b className="pv-dash">—</b> : (
                              <span className={`pv-ring ${v.score >= 70 ? 'hi' : v.score >= 40 ? 'mid' : 'lo'}`} style={{ '--p': Math.max(0, Math.min(100, Number(v.score) || 0)) }} title="Interest score 0-100: visits 10 each (max 30) + saved 15 + Buy Box match 15 + message 15 + offer 25 + viewed within 7 days 5 (+5 within 24h)"><b>{v.score}</b></span>
                            )}
                          </div>
                          <div className="pv-vend">
                            {renderContactBtns(v)}
                            <div className="um-actions-wrap" {...menuWrap(`row:${v._id || i}`)}>
                              <button type="button" className="pv-dots" aria-label="More" onClick={() => setMenuId(menuId === `row:${v._id || i}` ? null : `row:${v._id || i}`)}><Icon name="more" size={18} /></button>
                              {menuId === `row:${v._id || i}` && (
                                <div className="um-menu pv-row-menu">
                                  <button type="button" disabled={!v.userId} onClick={() => { setMenuId(null); navigate(`/admin/users/${v.userId}`) }}>View profile</button>
                                  <button type="button" disabled={!v.email} onClick={() => { setMenuId(null); navigator.clipboard?.writeText(v.email); showToast('Email copied') }}>Copy email</button>
                                  <button type="button" disabled={!v.phone} onClick={() => { setMenuId(null); navigator.clipboard?.writeText(v.phone); showToast('Phone copied') }}>Copy phone</button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
                <div className="pv-mfoot">Showing {viewersShown.length === 0 ? 0 : 1}–{viewersShown.length} of {viewers.length}</div>
              </>
            )}

            {modalTab === 'timeline' && (
              <div className="pv-timeline">
                {activityLoading ? (
                  <div className="pv-empty-sm">Loading activity…</div>
                ) : timelineGroups.length === 0 ? (
                  <div className="pv-empty-sm"><strong>No activity yet</strong>Views, saves, messages and offers on this listing appear here.</div>
                ) : timelineGroups.map((g) => (
                  <div className="pv-tl-group" key={g.key}>
                    <h5>{g.key}</h5>
                    {g.items.map((a, i) => {
                      const t = TL[a.type] || TL.view
                      const d = a.detail || {}
                      const bits = []
                      if (a.type === 'view') {
                        bits.push(`via ${(SOURCE_META[d.source]?.label) || cap(d.source)}`)
                        if (d.durationSec) bits.push(`${formatDuration(d.durationSec)} on page`)
                        if (d.location) bits.push(d.location)
                      }
                      if (d.preview) bits.push(`“${d.preview}”`)
                      return (
                        <div className="pv-tl-item" key={`${a.type}-${a.at}-${i}`}>
                          <span className={`pv-tl-ic t-${t.tone}`}><Icon name={t.icon} size={18} /></span>
                          <div className="pv-tl-body">
                            <p><strong>{a.name}</strong> {t.text}</p>
                            {bits.length > 0 && <span>{bits.join(' · ')}</span>}
                          </div>
                          <time>{new Date(a.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</time>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {compose && (
        <ContactModal kind={compose.kind} users={compose.users} busy={sending} onClose={() => setCompose(null)} onSend={sendContact} />
      )}

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminViews
