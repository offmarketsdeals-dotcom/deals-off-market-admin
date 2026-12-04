import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useApiCall } from '../hooks/useApiCall'
import {
  useAdminViewsOverview,
  useAdminPropertyInsights,
  useAdminPropertyViewers,
  useAdminControlCenter,
  useUpdateAdminProperty,
  useDeleteAdminProperty,
} from '../hooks/useAdminQueries'
import { ViewsPerfLine } from '../components/Charts/Charts'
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
} from '../utils/propertyAdmin'
import './AdminUsers.css'
import './AdminProperties.css'
import './AdminViews.css'

const ICONS = {
  views: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  users: <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  target: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>,
  heart: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z" />,
  leads: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  search: <><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,
}

const Icon = ({ name, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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

const weekLabels = () => {
  const arr = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    arr.push(d.toLocaleString('en-US', { month: 'short', day: 'numeric' }))
  }
  return arr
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
  const [drawer, setDrawer] = useState(null)
  const [drawerTab, setDrawerTab] = useState('overview')
  const [menuId, setMenuId] = useState(null)
  const [metaTick, setMetaTick] = useState(0)
  const [toast, setToast] = useState('')
  const [viewerNote, setViewerNote] = useState({})
  const [viewerFilter, setViewerFilter] = useState('all')
  const [pickedViewers, setPickedViewers] = useState(() => new Set())
  const [compose, setCompose] = useState(null) // { kind: 'email' | 'sms', users: [{ id, name }] }
  const [sending, setSending] = useState(false)
  const [activeKpi, setActiveKpi] = useState(null) // views | unique | time | matches | saves | leads
  const menuRef = useRef(null)

  const queryClient = useQueryClient()
  const { data, isLoading, error, refetch } = useAdminViewsOverview(1, 500)
  const { data: ccData } = useAdminControlCenter()
  const { data: insightsData, isLoading: insightsLoading } = useAdminPropertyInsights(drawer?._id)
  const { data: viewersData, isLoading: viewersLoading } = useAdminPropertyViewers(drawer?._id, !!drawer)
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


  const totals = useMemo(() => {
    const views = meta.totalViews ?? enriched.reduce((s, p) => s + (p.engagement.views || 0), 0)
    return {
      views,
      unique: meta.uniqueVisitors ?? 0,
      registered: meta.registeredVisitors ?? 0,
      anonymous: meta.anonymousVisitors ?? 0,
      avgTime: formatDuration(meta.avgTimeSec),
      matches: enriched.reduce((s, p) => s + (p.engagement.matches || 0), 0),
      saves: enriched.reduce((s, p) => s + (p.engagement.saves || 0), 0),
      leads: enriched.reduce((s, p) => s + (p.engagement.conversations || 0) + (p.engagement.offers || 0), 0),
    }
  }, [enriched, meta])

  const chartSeries = useMemo(() => {
    const series = meta.series || []
    return {
      labels: series.length
        ? series.map((d) => new Date(d.date + 'T00:00:00').toLocaleString('en-US', { month: 'short', day: 'numeric' }))
        : weekLabels(),
      views: series.length ? series.map((d) => d.views) : [0, 0, 0, 0, 0, 0, 0],
      unique: series.length ? series.map((d) => d.unique) : [0, 0, 0, 0, 0, 0, 0],
      saves: series.length ? series.map((d) => d.saves) : [0, 0, 0, 0, 0, 0, 0],
    }
  }, [meta])

  const topViewed = useMemo(() => [...enriched].sort((a, b) => b.engagement.views - a.engagement.views).slice(0, 5), [enriched])
  const topSaved = useMemo(() => [...enriched].sort((a, b) => b.engagement.saves - a.engagement.saves).slice(0, 5), [enriched])
  const hotListings = useMemo(
    () => [...enriched].filter((p) => p.heat > 0).sort((a, b) => b.heat - a.heat).slice(0, 5),
    [enriched]
  )

  const insights = useMemo(() => {
    const best = (list, score, min = 1) => {
      const sorted = [...list].map((p) => ({ p, v: score(p) })).filter((x) => x.v >= min).sort((a, b) => b.v - a.v)
      return sorted[0] || null
    }
    // Trending: most views in the last 7 days.
    const trending = best(enriched, (p) => p.engagement.views7d)
    // Traffic growth: biggest increase in weekly views vs the 7 days before.
    const growth = best(enriched, (p) => p.engagement.views7d - p.engagement.viewsPrev7d)
    const mostSaved = best(enriched, (p) => p.engagement.saves)
    // Low conversion: 20+ views, ranked by fewest conversations + offers per view.
    const lowConv = [...enriched]
      .filter((p) => p.engagement.views >= 20)
      .map((p) => ({ p, rate: (p.engagement.offers + p.engagement.conversations) / p.engagement.views }))
      .sort((a, b) => a.rate - b.rate || b.p.engagement.views - a.p.engagement.views)[0] || null
    const mostMatches = best(enriched, (p) => p.engagement.matches)
    return [
      { tone: 'orange', label: '🔥 Trending Listing', prop: trending?.p, note: trending ? `${trending.v} views in the last 7 days` : 'No views in the last 7 days' },
      { tone: 'green', label: '⬆️ Biggest Traffic Growth', prop: growth?.p, note: growth ? `+${growth.v} views vs previous 7 days` : 'No week-over-week growth yet' },
      { tone: 'gold', label: '⭐ Most Saved Property', prop: mostSaved?.p, note: mostSaved ? `${mostSaved.v} saves` : 'No saves yet' },
      { tone: 'red', label: '⚠️ High Views, Low Conversion', prop: lowConv?.p, note: lowConv ? `${lowConv.p.engagement.views} views · ${lowConv.p.engagement.offers + lowConv.p.engagement.conversations} conversations/offers` : 'No listing has 20+ views yet' },
      { tone: 'purple', label: '🤝 Most Buy Box Matches', prop: mostMatches?.p, note: mostMatches ? `${mostMatches.v} matching Buy Boxes` : 'No Buy Box matches yet' },
    ]
  }, [enriched])

  const cities = useMemo(() => {
    const set = new Set(enriched.map((p) => p.location?.address?.city).filter(Boolean))
    return [...set].sort()
  }, [enriched])

  const propertyTypes = useMemo(() => {
    const set = new Set(
      enriched
        .map((p) => p.propertyTypeName)
        .filter((t) => t && t !== '—')
    )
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

      // KPI-driven filters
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

  useEffect(() => {
    if (!drawer) return
    const fresh = enriched.find((p) => p._id === drawer._id)
    if (fresh) setDrawer(fresh)
  }, [enriched]) // eslint-disable-line react-hooks/exhaustive-deps

  const patchPropertyCache = (propertyId, patch) => {
    const id = String(propertyId)
    queryClient.setQueriesData({ queryKey: ['admin', 'views'] }, (old) => {
      if (!old?.data || !Array.isArray(old.data)) return old
      return {
        ...old,
        data: old.data.map((p) => (String(p._id) === id ? { ...p, ...patch } : p)),
      }
    })
    queryClient.setQueriesData({ queryKey: ['admin', 'properties'] }, (old) => {
      if (!old?.data || !Array.isArray(old.data)) return old
      return {
        ...old,
        data: old.data.map((p) => (String(p._id) === id ? { ...p, ...patch } : p)),
      }
    })
    setPropertyMeta(propertyId, {
      featured: patch.featured,
      adminStatus: patch.adminStatus === 'ok' ? null : patch.adminStatus,
    })
    setMetaTick((t) => t + 1)
    setDrawer((d) => (d && String(d._id) === id ? { ...d, ...patch } : d))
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

  const setFilter = (k, v) => setFilters((f) => ({ ...f, [k]: v }))

  const handleAction = (actionId, property) => {
    switch (actionId) {
      case 'view':
        window.open(publicPropertyUrl(config.weburl, property._id), '_blank', 'noopener,noreferrer')
        break
      case 'edit':
        setDrawer(property)
        setDrawerTab('overview')
        break
      case 'seller':
        if (property.owner?._id) navigate(`/admin/users/${property.owner._id}`)
        else showToast('No seller linked')
        break
      case 'analytics':
        navigate(`/admin/properties/${property._id}/insights`)
        break
      case 'feature':
        applyPropertyPatch(
          property,
          { featured: !property.featured },
          property.featured ? 'Unfeatured' : 'Featured'
        )
        break
      case 'link':
        navigator.clipboard?.writeText(publicPropertyUrl(config.weburl, property._id))
        showToast('Link copied')
        break
      case 'pause':
        applyPropertyPatch(
          property,
          { adminStatus: property.displayStatus === 'paused' ? 'ok' : 'paused' },
          'Listing status updated'
        )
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
            if (drawer && String(drawer._id) === String(property._id)) setDrawer(null)
            showToast('Listing deleted')
          })
          .catch((e) => showToast(e?.message || 'Could not delete'))
        break
      default:
        break
    }
  }

  const liveStats = insightsData?.data?.stats
  const viewersRaw = viewersData?.data?.viewers || viewersData?.data || []
  const viewerSummary = viewersData?.data?.summary || null

  const viewers = useMemo(() => {
    const list = Array.isArray(viewersRaw) ? viewersRaw : []
    return list.map((v) => {
      const user = v.user || null
      const userId = user?._id || v.userId || null
      const isAnon = !userId
      return {
        ...v,
        user,
        userId,
        isAnon,
        name: user?.name || (isAnon ? 'Anonymous visitor' : 'Unknown user'),
        email: user?.email || '',
        phone: user?.phone || '',
        location: v.location || '',
        viewCount: v.viewCount || 0,
        score: v.interestScore ?? 0,
      }
    }).sort((a, b) => b.score - a.score || new Date(b.lastViewedAt || 0) - new Date(a.lastViewedAt || 0))
  }, [viewersRaw])

  const viewersShown = useMemo(() => viewers.filter((v) => {
    if (viewerFilter === 'registered') return !v.isAnon
    if (viewerFilter === 'anonymous') return v.isAnon
    if (viewerFilter === 'saved') return v.saved
    if (viewerFilter === 'match') return v.buyBoxMatch
    if (viewerFilter === 'messaged') return v.messaged
    if (viewerFilter === 'offered') return v.offered
    return true
  }), [viewers, viewerFilter])

  const trackedVisits = viewers.reduce((s, v) => s + (v.viewCount || 0), 0)
  const untrackedViews = Math.max(0, (viewerSummary?.totalViews || 0) - trackedVisits)

  const togglePick = (id) => setPickedViewers((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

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

  const drawerEng = liveStats
    ? {
        views: liveStats.totalViews,
        unique: liveStats.uniqueViewers,
        saves: liveStats.saves,
        leads: liveStats.questions,
        offers: liveStats.offers,
        matches: drawer?.engagement?.matches ?? 0,
        conversations: liveStats.conversations,
        shares: liveStats.shares ?? 0,
      }
    : drawer?.engagement

  const selectedList = useMemo(
    () => enriched.filter((p) => selected.has(p._id)),
    [enriched, selected]
  )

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

  const conversion = drawerEng?.views
    ? `${Math.round(((drawerEng.offers || 0) / drawerEng.views) * 1000) / 10}%`
    : '0%'

  const dateRange = `${weekLabels()[0]} – ${weekLabels()[6]}, ${new Date().getFullYear()}`

  const kpis = [
    { id: 'views', tone: 'blue', icon: 'views', label: 'Total Property Views', value: totals.views, sub: 'Every page view, all time', hint: 'Showing properties ranked by views' },
    { id: 'unique', tone: 'green', icon: 'users', label: 'Unique Visitors', value: totals.unique, sub: `${totals.registered} registered · ${totals.anonymous} anonymous`, hint: 'Showing properties ranked by unique visitors' },
    { id: 'time', tone: 'purple', icon: 'clock', label: 'Avg. Time on Listing', value: totals.avgTime, sub: 'Timed visits only', hint: 'Showing high-engagement listings' },
    { id: 'matches', tone: 'orange', icon: 'target', label: 'Buy Box Matches', value: totals.matches, sub: 'Listing ↔ Buy Box matches', hint: 'Filtered to listings with buy box matches' },
    { id: 'saves', tone: 'gold', icon: 'heart', label: 'Saved Properties', value: totals.saves, sub: 'Watchlist saves', hint: 'Filtered to listings with saves' },
    { id: 'leads', tone: 'pink', icon: 'leads', label: 'Contact Requests / Leads', value: totals.leads, sub: 'Conversations + offers', hint: 'Filtered to listings with leads or offers' },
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

  const from = filtered.length === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, filtered.length)

  return (
    <div className="um">
      <header className="um-head">
        <div>
          <h2>Property Views / Analytics</h2>
          <p>Track performance, buyer activity, and engagement across all listings.</p>
        </div>
        <div className="um-head-actions">
          <span className="um-btn" style={{ cursor: 'default' }}>
            <Icon name="calendar" size={14} /> {dateRange}
          </span>
          <button type="button" className="um-btn" onClick={() => refetch()}>
            Refresh
          </button>
          <button
            type="button"
            className="um-btn"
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
            <Icon name="download" size={14} /> Export
          </button>
        </div>
      </header>

      <div className="um-kpis">
        {kpis.map((k) => (
          <button
            key={k.id}
            type="button"
            className={`um-kpi t-${k.tone} is-link${activeKpi === k.id ? ' is-active' : ''}`}
            onClick={() => onKpiClick(k)}
            aria-pressed={activeKpi === k.id}
            title={k.hint}
          >
            <div className="um-kpi-top">
              <span className="um-kpi-icon"><Icon name={k.icon} size={14} /></span>
              <span className="um-kpi-label">{k.label}</span>
            </div>
            <div className="um-kpi-value">
              {isLoading ? '…' : (typeof k.value === 'number' ? Number(k.value).toLocaleString() : k.value)}
            </div>
            <span className="um-kpi-delta">{k.sub}</span>
          </button>
        ))}
      </div>

      <div className="pv-analytics">
        <div className="pv-chart-card">
          <h3>Views Over Time</h3>
          <p>Last 7 days marketplace traffic</p>
          <div className="pv-chart">
            <ViewsPerfLine
              labels={chartSeries.labels}
              views={chartSeries.views}
              unique={chartSeries.unique}
              saves={chartSeries.saves}
            />
          </div>
        </div>

        <div className="pv-lists">
          <div className="pv-list-card">
            <h4>🏆 Most Viewed Listings</h4>
            <p>Highest total views, all time</p>
            {topViewed.length ? topViewed.map((p) => (
              <button key={p._id} type="button" className="pv-list-row" onClick={() => { setDrawer(p); setDrawerTab('viewers'); setViewerFilter('all'); setPickedViewers(new Set()) }}>
                {p.image ? <img src={p.image} alt="" /> : <span className="pv-list-ph">🏠</span>}
                <div>
                  <strong>{p.title || 'Untitled'}</strong>
                  <span>{p.cityState}</span>
                </div>
                <b>{Number(p.engagement.views).toLocaleString()}</b>
              </button>
            )) : <div className="um-empty">No view data yet</div>}
          </div>

          <div className="pv-list-card">
            <h4>🔥 Hottest Listings</h4>
            <p>Ranked by heat score (see formula in listing)</p>
            {hotListings.length ? hotListings.map((p) => (
              <button key={p._id} type="button" className="pv-list-row" onClick={() => { setDrawer(p); setDrawerTab('viewers'); setViewerFilter('all'); setPickedViewers(new Set()) }}>
                {p.image ? <img src={p.image} alt="" /> : <span className="pv-list-ph">🏠</span>}
                <div>
                  <strong>{p.title || 'Untitled'}</strong>
                  <span>{p.engagement.saves} saves · {p.engagement.matches} matches</span>
                </div>
                <b>{p.heat}</b>
              </button>
            )) : <div className="um-empty">No hot listings yet</div>}
          </div>
        </div>
      </div>

      <div className="pv-insights">
        <h3>Smart Insights</h3>
        <p className="um-muted" style={{ margin: '4px 0 0' }}>Listings that need attention right now</p>
        <div className="pv-insight-grid">
          {insights.map((ins) => (
            <button
              key={ins.label}
              type="button"
              className={`pv-insight t-${ins.tone}`}
              onClick={() => ins.prop && (setDrawer(ins.prop), setDrawerTab('viewers'), setViewerFilter('all'), setPickedViewers(new Set()))}
              disabled={!ins.prop}
            >
              <span className="label">{ins.label}</span>
              <strong>{ins.prop?.title || '—'}</strong>
              <em>{ins.note}</em>
            </button>
          ))}
        </div>
      </div>

      <div className="um-toolbar">
        <div className="um-search">
          <Icon name="search" size={15} />
          <input
            type="search"
            placeholder="Search address, ID, or seller…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {activeKpi && (
          <button
            type="button"
            className="um-btn sm"
            onClick={() => { setActiveKpi(null); showToast('Filter cleared') }}
          >
            Clear: {kpis.find((k) => k.id === activeKpi)?.label}
          </button>
        )}
        <div className="um-filters">
          <select className="um-select" value={filters.city} onChange={(e) => setFilter('city', e.target.value)}>
            <option value="all">All Cities</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="um-select" value={filters.seller} onChange={(e) => setFilter('seller', e.target.value)}>
            <option value="all">All Sellers</option>
            {sellers.map((s) => <option key={s._id} value={s._id}>{s.name || s.email}</option>)}
          </select>
          <select className="um-select" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="under_contract">Under Contract</option>
            <option value="sold">Sold</option>
            <option value="paused">Paused</option>
          </select>
          <select className="um-select" value={filters.featured} onChange={(e) => setFilter('featured', e.target.value)}>
            <option value="all">Featured</option>
            <option value="yes">Featured only</option>
            <option value="no">Not featured</option>
          </select>
          <select className="um-select" value={filters.propertyType} onChange={(e) => setFilter('propertyType', e.target.value)}>
            <option value="all">Property Type</option>
            {propertyTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select className="um-select" value={filters.hasMatches} onChange={(e) => setFilter('hasMatches', e.target.value)}>
            <option value="all">Has Matches</option>
            <option value="yes">With matches</option>
          </select>
          <select className="um-select" value={filters.hasOffers} onChange={(e) => setFilter('hasOffers', e.target.value)}>
            <option value="all">Has Offers</option>
            <option value="yes">With offers</option>
          </select>
          <select className="um-select" value={filters.hasMessages} onChange={(e) => setFilter('hasMessages', e.target.value)}>
            <option value="all">Has Messages</option>
            <option value="yes">With messages</option>
          </select>
          <input className="um-select" style={{ width: 100 }} type="number" placeholder="Min views" value={filters.minViews} onChange={(e) => setFilter('minViews', e.target.value)} />
          <input className="um-select" style={{ width: 100 }} type="number" placeholder="Max views" value={filters.maxViews} onChange={(e) => setFilter('maxViews', e.target.value)} />
        </div>
      </div>

      {selected.size > 0 && (
        <div className="um-bulk pv-bulk" role="toolbar" aria-label="Bulk actions">
          <strong>{selected.size} selected</strong>
          <div className="um-bulk-actions">
            <button type="button" className="um-btn sm" onClick={() => applyPropertyPatch(selectedList, { featured: true }, `Featured ${selected.size} listing${selected.size === 1 ? '' : 's'}`)}>Feature</button>
            <button type="button" className="um-btn sm" onClick={() => applyPropertyPatch(selectedList, { adminStatus: 'paused' }, `Paused ${selected.size} listing${selected.size === 1 ? '' : 's'}`)}>Pause</button>
            <button type="button" className="um-btn sm" onClick={() => applyPropertyPatch(selectedList, { adminStatus: 'ok' }, `Unpaused ${selected.size} listing${selected.size === 1 ? '' : 's'}`)}>Unpause</button>
            <button type="button" className="um-btn sm" onClick={() => {
              const links = selectedList.map((p) => publicPropertyUrl(config.weburl, p._id)).join('\n')
              navigator.clipboard?.writeText(links)
              showToast('Public links copied')
            }}>Copy Links</button>
            <button type="button" className="um-btn sm" onClick={() => exportSelected(selectedList)}>Export</button>
            <button
              type="button"
              className="um-btn sm"
              onClick={() => {
                if (selectedList[0]) {
                  setDrawer(selectedList[0])
                  setDrawerTab('viewers')
                }
              }}
            >
              View Analytics
            </button>
            <button type="button" className="um-btn sm ghost" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        </div>
      )}

      <div className="um-table-card pv-table-card" id="pv-listings-table">
        <div className="pv-table-wrap">
          <table className="um-table pv-table">
            <thead>
              <tr>
                <th className="pv-col-check">
                  <input
                    type="checkbox"
                    className="um-check"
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
                    className={`${selected.has(p._id) ? 'is-selected' : ''} ${drawer?._id === p._id ? 'is-open' : ''}`}
                    onClick={() => { setDrawer(p); setDrawerTab('viewers'); setViewerFilter('all'); setPickedViewers(new Set()) }}
                  >
                    <td className="pv-col-check" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="um-check"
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
                        <div className="pm-thumb">
                          {p.image ? <img src={p.image} alt="" /> : <span>🏠</span>}
                        </div>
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
                          <div className="um-user-copy">
                            <strong>{p.owner.name || '—'}</strong>
                          </div>
                        </div>
                      ) : '—'}
                    </td>
                    <td className="pv-col-heat">
                      <div
                        className={`pv-heat${p.heat >= 75 ? ' hot' : p.heat >= 45 ? ' warm' : ''}`}
                        style={{ '--pct': p.heat }}
                      >
                        {p.heat}
                      </div>
                    </td>
                    <td className="pv-col-num"><span className="um-num">{Number(p.engagement.views).toLocaleString()}</span></td>
                    <td className="pv-col-num"><span className="um-num">{Number(p.engagement.unique).toLocaleString()}</span></td>
                    <td className="pv-col-num"><span className="um-num">{Number(p.engagement.saves).toLocaleString()}</span></td>
                    <td className="pv-col-num"><span className="um-num">{Number(p.engagement.offers).toLocaleString()}</span></td>
                    <td className="pv-col-time"><span className="um-muted">{p.engagement.avgTime}</span></td>
                    <td className="pv-col-date"><span className="um-muted">{p.engagement.lastViewedAt ? timeAgo(p.engagement.lastViewedAt) : 'Never'}</span></td>
                    <td className="pv-col-status"><span className={`pm-status ${p.displayStatus}`}>{String(p.displayStatus).replace(/_/g, ' ')}</span></td>
                    <td className="pv-col-menu" onClick={(e) => e.stopPropagation()}>
                      <div className="um-actions-wrap" ref={menuId === p._id ? menuRef : null}>
                        <button type="button" className={`um-more${menuId === p._id ? ' open' : ''}`} onClick={() => setMenuId(menuId === p._id ? null : p._id)}>⋮</button>
                        {menuId === p._id && (
                          <div className="um-menu">
                            {MENU.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                className={item.danger ? 'danger' : ''}
                                onClick={() => { setMenuId(null); handleAction(item.id, p) }}
                              >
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
        </div>
        <div className="um-pager">
          <div className="um-pager-info">Showing {from}–{to} of {filtered.length.toLocaleString()}</div>
          <div className="um-pager-controls">
            <button type="button" className="um-page-btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>‹</button>
            <span className="um-muted">Page {page} of {pages}</span>
            <button type="button" className="um-page-btn" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>›</button>
          </div>
          <select className="um-select" value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
            {[5, 8, 10, 25].map((n) => <option key={n} value={n}>{n} per page</option>)}
          </select>
        </div>
      </div>

      {drawer && (
        <>
          <div className="um-drawer-backdrop" onClick={() => setDrawer(null)} />
          <aside className="um-drawer" style={{ width: drawerTab === 'viewers' ? 'min(960px, 100vw)' : 'min(480px, 100vw)' }} role="dialog">
            <div className="um-drawer-head">
              <div className="um-drawer-head-copy">
                <h3>{drawer.title || 'Property'}</h3>
                <p>{drawer.cityState}</p>
              </div>
              <button type="button" className="um-drawer-close" onClick={() => setDrawer(null)}>×</button>
            </div>

            <div className="um-drawer-tabs">
              {[
                { id: 'viewers', label: 'Who Viewed' },
                { id: 'overview', label: 'Overview' },
              ].map((t) => (
                <button key={t.id} type="button" className={drawerTab === t.id ? 'active' : ''} onClick={() => setDrawerTab(t.id)}>
                  {t.label}
                </button>
              ))}
            </div>

            <div className="um-drawer-body">
              {drawerTab === 'overview' && (
                <>
                  <div className="pm-drawer-media">
                    {(propertyImage(drawer) || drawer.image)
                      ? <img src={drawer.image || propertyImage(drawer)} alt="" />
                      : <div className="ph">No photo</div>}
                  </div>
                  <div>
                    <span className={`pm-status ${drawer.displayStatus}`}>{String(drawer.displayStatus).replace(/_/g, ' ')}</span>
                    <div className="pm-price">{formatMoney(drawer.price)}</div>
                    <p className="um-muted" style={{ margin: 0 }}>{drawer.address}</p>
                  </div>

                  <div className="pm-drawer-stats">
                    {[
                      { tone: 'blue', label: 'Views', value: drawerEng?.views, tab: 'viewers' },
                      { tone: 'teal', label: 'Unique Visitors', value: drawerEng?.unique, tab: 'viewers' },
                      { tone: 'pink', label: 'Saves', value: drawerEng?.saves, insight: 'saves' },
                      { tone: 'green', label: 'Matches', value: drawerEng?.matches, insight: 'views' },
                      { tone: 'purple', label: 'Messages', value: drawerEng?.conversations ?? drawerEng?.leads, insight: 'questions' },
                      { tone: 'orange', label: 'Offers', value: drawerEng?.offers, insight: 'offers' },
                      { tone: 'gold', label: 'Shares', value: drawerEng?.shares ?? 0, insight: 'views' },
                    ].map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        className={`pm-drawer-stat t-${s.tone}`}
                        title={`Open ${s.label}`}
                        onClick={() => {
                          if (s.tab) {
                            setDrawerTab(s.tab)
                            return
                          }
                          if (s.insight && drawer?._id) {
                            navigate(`/admin/properties/${drawer._id}/insights?tab=${s.insight}`)
                          }
                        }}
                      >
                        <strong>{insightsLoading && !liveStats ? '…' : Number(s.value || 0).toLocaleString()}</strong>
                        <em>{s.label}</em>
                      </button>
                    ))}
                  </div>

                  <div className="um-kv">
                    <div className="um-kv-row"><span>Conversion</span><b>{conversion}</b></div>
                    <div className="um-kv-row"><span>Listing Type</span><b>{listingTypeLabel(drawer.listingType)}</b></div>
                    <div className="um-kv-row" title={HEAT_FORMULA}><span>Heat Score</span><b>{drawer.heat} / 100</b></div>
                    <p className="um-muted" style={{ fontSize: 11, margin: '4px 0 0' }}>{HEAT_FORMULA}</p>
                    <div className="um-kv-row"><span>Listed</span><b>{formatDate(drawer.createdAt)}</b></div>
                  </div>

                  {drawer.owner && (
                    <div className="pm-seller-card">
                      {drawer.owner.imgUrl
                        ? <img className="um-avatar" src={drawer.owner.imgUrl} alt="" />
                        : <span className="um-avatar">{(drawer.owner.name || '?').charAt(0).toUpperCase()}</span>}
                      <div className="um-user-copy">
                        <strong>{drawer.owner.name || 'Seller'}</strong>
                        <span>{drawer.owner.email}{drawer.owner.phone ? ` · ${drawer.owner.phone}` : ''}</span>
                      </div>
                      <button type="button" className="um-btn sm" onClick={() => navigate(`/admin/users/${drawer.owner._id}`)}>Profile</button>
                    </div>
                  )}

                  <div className="um-quick-grid">
                    <button type="button" onClick={() => handleAction('view', drawer)}>View Listing</button>
                    <button type="button" onClick={() => handleAction('analytics', drawer)}>Full Analytics</button>
                    <button type="button" onClick={() => handleAction('feature', drawer)}>Feature Listing</button>
                    <button type="button" onClick={() => handleAction('pause', drawer)}>Pause Listing</button>
                  </div>
                </>
              )}

              {drawerTab === 'viewers' && (
                <div className="pv-viewer">
                  <h4 className="um-section-title">Who is interested in this property?</h4>
                  <div className="pv-vsummary">
                    <div><strong>{(viewerSummary?.totalViews ?? drawer.engagement.views).toLocaleString()}</strong><span>Total views</span></div>
                    <div><strong>{(viewerSummary?.uniqueVisitors ?? 0).toLocaleString()}</strong><span>Unique visitors</span></div>
                    <div><strong>{(viewerSummary?.registeredViewers ?? 0).toLocaleString()}</strong><span>Registered users</span></div>
                    <div><strong>{(viewerSummary?.anonymousVisitors ?? 0).toLocaleString()}</strong><span>Anonymous visitors</span></div>
                    <div><strong>{(viewerSummary?.interestedNoView ?? 0).toLocaleString()}</strong><span>Saved / chatted, no tracked view</span></div>
                  </div>
                  <p className="pv-vnote">
                    Total views counts every page view. Unique visitors are distinct people (logged-in users by account, anonymous visitors by browser).
                    {untrackedViews > 0 ? ` ${untrackedViews.toLocaleString()} older views were recorded before visitor identity was tracked, so they cannot be attributed to a person.` : ''}
                  </p>

                  <div className="pv-vtoolbar">
                    <select className="um-select" value={viewerFilter} onChange={(e) => setViewerFilter(e.target.value)}>
                      <option value="all">Everyone ({viewers.length})</option>
                      <option value="registered">Registered users</option>
                      <option value="anonymous">Anonymous visitors</option>
                      <option value="saved">Saved the property</option>
                      <option value="match">Matches their Buy Box</option>
                      <option value="messaged">Sent a message</option>
                      <option value="offered">Submitted an offer</option>
                    </select>
                    <div className="pv-vbulk">
                      <button
                        type="button"
                        className="um-btn sm"
                        disabled={pickedViewers.size === 0}
                        onClick={() => setCompose({ kind: 'email', users: viewers.filter((v) => pickedViewers.has(v.userId)).map((v) => ({ id: v.userId, name: v.name })) })}
                      >
                        Email selected ({pickedViewers.size})
                      </button>
                      <button
                        type="button"
                        className="um-btn sm"
                        disabled={pickedViewers.size === 0}
                        onClick={() => setCompose({ kind: 'sms', users: viewers.filter((v) => pickedViewers.has(v.userId)).map((v) => ({ id: v.userId, name: v.name })) })}
                      >
                        Text selected ({pickedViewers.size})
                      </button>
                    </div>
                  </div>

                  {viewersLoading ? (
                    <div className="um-empty">Loading viewers…</div>
                  ) : viewersShown.length === 0 ? (
                    <div className="um-empty">
                      <strong>{viewers.length === 0 ? 'No identified viewers yet' : 'No one matches this filter'}</strong>
                      {viewers.length === 0 ? 'People who view, save or message about this listing appear here.' : ''}
                    </div>
                  ) : (
                    <div className="pv-vtable-wrap">
                      <table className="pv-vtable">
                        <thead>
                          <tr>
                            <th />
                            <th>Buyer</th>
                            <th>Location</th>
                            <th title="Number of tracked page views">Visits</th>
                            <th>Last viewed</th>
                            <th>Saved</th>
                            <th title="Whether this listing matches the buyer's Buy Box">Buy Box</th>
                            <th>Message</th>
                            <th>Offer</th>
                            <th title="Interest score 0-100: visits 10 each (max 30) + saved 15 + Buy Box match 15 + message 15 + offer 25 + viewed within 7 days 5 (+5 within 24h)">Interest</th>
                            <th>Contact</th>
                          </tr>
                        </thead>
                        <tbody>
                          {viewersShown.map((v, i) => {
                            const key = v._id || i
                            const yn = (b) => <span className={`pv-yn ${b ? 'yes' : 'no'}`}>{b ? 'Yes' : 'No'}</span>
                            return (
                              <tr key={key}>
                                <td>
                                  {v.userId && <input type="checkbox" className="um-check" checked={pickedViewers.has(v.userId)} onChange={() => togglePick(v.userId)} />}
                                </td>
                                <td>
                                  <div className="um-user-cell">
                                    {v.user?.imgUrl
                                      ? <img className="um-avatar" src={v.user.imgUrl} alt="" />
                                      : <span className="um-avatar">{v.isAnon ? '?' : (v.name || '?').charAt(0).toUpperCase()}</span>}
                                    <div className="um-user-copy">
                                      <strong>{v.name} <span className={`pv-badge ${v.isAnon ? 'anon' : 'reg'}`}>{v.isAnon ? 'Anonymous' : 'Registered'}</span></strong>
                                      {v.email && <span>{v.email}</span>}
                                      {v.phone && <span>{v.phone}</span>}
                                      {v.isAnon && <span title={v.visitorId || ''}>{(() => { const id = String(v.visitorId || v._id || '').replace('anon:', '').replace('unknown', '').slice(0, 8); return id ? 'Visitor ' + id : 'Browser not identified' })()}</span>}
                                    </div>
                                  </div>
                                </td>
                                <td>{v.location || '—'}</td>
                                <td><b>{v.viewCount}</b></td>
                                <td title={v.lastViewedAt ? formatDate(v.lastViewedAt, true) : ''}>{v.lastViewedAt ? formatDate(v.lastViewedAt, true) : '—'}</td>
                                <td>{yn(v.saved)}</td>
                                <td>{v.hasBuyBox ? yn(v.buyBoxMatch) : <span className="pv-yn no" title="No Buy Box">No Buy Box</span>}</td>
                                <td>{yn(v.messaged)}</td>
                                <td>{yn(v.offered)}</td>
                                <td><span className="pv-score" title="Interest score">{v.score}</span></td>
                                <td>
                                  <div className="pv-vactions">
                                    {v.userId && <button type="button" className="um-btn sm" onClick={() => navigate(`/admin/users/${v.userId}`)}>Profile</button>}
                                    {v.userId && v.email && <button type="button" className="um-btn sm" onClick={() => setCompose({ kind: 'email', users: [{ id: v.userId, name: v.name }] })}>Email</button>}
                                    {v.userId && v.phone && <button type="button" className="um-btn sm" onClick={() => setCompose({ kind: 'sms', users: [{ id: v.userId, name: v.name }] })}>SMS</button>}
                                    {v.userId && <button type="button" className="um-btn sm" onClick={() => navigate(`/admin/chats?user=${v.userId}`)}>Chat</button>}
                                    {v.isAnon && <span className="um-muted" style={{ fontSize: 11 }}>Not logged in — no contact info</span>}
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="um-drawer-foot">
              <button type="button" className="um-btn" onClick={() => setDrawer(null)}>Close</button>
              <button type="button" className="um-btn primary" onClick={() => navigate(`/admin/properties/${drawer._id}/insights`)}>
                Open Full Insights
              </button>
            </div>
          </aside>
        </>
      )}

      {compose && (
        <ContactModal
          kind={compose.kind}
          users={compose.users}
          busy={sending}
          onClose={() => setCompose(null)}
          onSend={sendContact}
        />
      )}

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminViews
