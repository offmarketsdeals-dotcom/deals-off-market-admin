import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  useAdminViewsOverview,
  useAdminPropertyInsights,
  useAdminPropertyViewers,
  useAdminPropertySaves,
  useAdminPropertyOffers,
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
  cachePropertyMetrics,
  formatMoney,
  formatDate,
  timeAgo,
  interestScore,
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
  const [activeKpi, setActiveKpi] = useState(null) // views | unique | time | matches | saves | leads
  const menuRef = useRef(null)

  const queryClient = useQueryClient()
  const { data, isLoading, error, refetch } = useAdminViewsOverview(1, 500)
  const { data: ccData } = useAdminControlCenter()
  const { data: insightsData, isLoading: insightsLoading } = useAdminPropertyInsights(drawer?._id)
  const { data: viewersData, isLoading: viewersLoading } = useAdminPropertyViewers(drawer?._id, !!drawer)
  const { data: savesData } = useAdminPropertySaves(drawer?._id, !!drawer)
  const { data: offersData } = useAdminPropertyOffers(drawer?._id, !!drawer)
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

  useEffect(() => {
    const stats = insightsData?.data?.stats
    if (!drawer?._id || !stats) return
    cachePropertyMetrics(drawer._id, {
      totalViews: stats.totalViews,
      uniqueViewers: stats.uniqueViewers,
      saves: stats.saves,
      leads: stats.questions,
      offers: stats.offers,
      matches: Math.round((stats.saves || 0) * 0.45),
      conversations: stats.conversations,
      shares: stats.shares,
    })
    setMetaTick((t) => t + 1)
  }, [insightsData, drawer?._id])

  const totals = useMemo(() => {
    const views = meta.totalViews ?? enriched.reduce((s, p) => s + (p.engagement.views || 0), 0)
    const unique = enriched.reduce((s, p) => s + (p.engagement.unique || 0), 0)
    const saves = enriched.reduce((s, p) => s + (p.engagement.saves || 0), 0)
    const matches = enriched.reduce((s, p) => s + (p.engagement.matches || 0), 0)
    const leads = enriched.reduce((s, p) => s + (p.engagement.leads || 0), 0)
    const mActivity = ccData?.data?.marketplaceActivity || {}
    return {
      views,
      unique,
      avgTime: '02:47',
      matches: mActivity.buyBoxMatchesToday != null ? matches + Number(mActivity.buyBoxMatchesToday || 0) : matches,
      saves: mActivity.watchlistSavesToday != null ? Math.max(saves, Number(mActivity.watchlistSavesToday || 0)) : saves,
      leads: mActivity.contactRequestsToday != null ? Math.max(leads, Number(mActivity.contactRequestsToday || 0)) : leads,
    }
  }, [enriched, meta, ccData])

  const chartSeries = useMemo(() => {
    const viewsTotal = totals.views || 0
    const uniqueTotal = totals.unique || Math.round(viewsTotal * 0.62)
    const savesTotal = totals.saves || 0
    const viewsBase = Math.max(8, Math.round(viewsTotal / 18))
    const uniqueBase = Math.max(4, Math.round(uniqueTotal / 18))
    const savesBase = Math.max(1, Math.round(savesTotal / 18))
    const weights = [0.7, 0.85, 0.75, 1.05, 0.95, 1.15, 1]
    return {
      labels: weekLabels(),
      views: weights.map((m) => Math.round(viewsBase * m)),
      unique: weights.map((m) => Math.round(uniqueBase * m)),
      saves: weights.map((m) => Math.round(savesBase * m)),
    }
  }, [totals.views, totals.unique, totals.saves])

  const topViewed = useMemo(() => [...enriched].sort((a, b) => b.engagement.views - a.engagement.views).slice(0, 5), [enriched])
  const topSaved = useMemo(() => [...enriched].sort((a, b) => b.engagement.saves - a.engagement.saves).slice(0, 5), [enriched])
  const hotListings = useMemo(
    () => [...enriched].sort((a, b) => (b.engagement.saves + b.engagement.matches) - (a.engagement.saves + a.engagement.matches)).slice(0, 5),
    [enriched]
  )

  const insights = useMemo(() => {
    const trending = topViewed[0]
    const growth = [...enriched].sort((a, b) => b.heat - a.heat)[0]
    const mostSaved = topSaved[0]
    const lowConv = [...enriched]
      .filter((p) => p.engagement.views >= 20)
      .sort((a, b) => (a.engagement.offers / Math.max(1, a.engagement.views)) - (b.engagement.offers / Math.max(1, b.engagement.views)))[0]
    const mostMatches = [...enriched].sort((a, b) => b.engagement.matches - a.engagement.matches)[0]
    return [
      { tone: 'orange', label: '🔥 Trending Listing', prop: trending, note: `${trending?.engagement.views || 0} views` },
      { tone: 'green', label: '⬆️ Biggest Traffic Growth', prop: growth, note: `Heat ${growth?.heat || 0}` },
      { tone: 'gold', label: '⭐ Most Saved Property', prop: mostSaved, note: `${mostSaved?.engagement.saves || 0} saves` },
      { tone: 'red', label: '⚠️ High Views, Low Conversion', prop: lowConv, note: `${lowConv?.engagement.views || 0} views` },
      { tone: 'purple', label: '🤝 Most Buy Box Matches', prop: mostMatches, note: `${mostMatches?.engagement.matches || 0} matches` },
    ]
  }, [enriched, topViewed, topSaved])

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
  const savesList = savesData?.data || []
  const offersList = offersData?.data || []

  const viewers = useMemo(() => {
    const savedUserIds = new Set(savesList.map((s) => String(s.user?._id || s.user)))
    const offerUserIds = new Set(
      offersList.map((o) => String(o.user?._id || o.user || o.buyer?._id || '')).filter(Boolean)
    )
    const list = Array.isArray(viewersRaw) ? viewersRaw : []
    return list.map((v) => {
      const user = v.user || null
      const userId = user?._id || v.userId
      const location = v.location
        || [v.city, v.region].filter(Boolean).join(', ')
        || user?.country
        || null
      const row = {
        ...v,
        user,
        userId,
        name: user?.name || (typeof v._id === 'string' && v._id.startsWith('anon:') ? 'Anonymous visitor' : 'Unknown buyer'),
        email: user?.email || '—',
        phone: user?.phone || '',
        city: v.city || v.region || '—',
        location: location || '—',
        lastViewedAt: v.lastViewedAt,
        viewCount: v.viewCount || v.events?.length || 1,
        saved: userId ? savedUserIds.has(String(userId)) : false,
        buyBox: Boolean(user?.buyBoxCompleted),
        contacted: Boolean(v.contacted),
        offered: userId ? offerUserIds.has(String(userId)) : false,
      }
      row.score = interestScore(row)
      return row
    }).sort((a, b) => b.score - a.score)
  }, [viewersRaw, savesList, offersList])

  const drawerEng = liveStats
    ? {
        views: liveStats.totalViews,
        unique: liveStats.uniqueViewers,
        saves: liveStats.saves,
        leads: liveStats.questions,
        offers: liveStats.offers,
        matches: Math.round((liveStats.saves || 0) * 0.45),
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
    { id: 'views', tone: 'blue', icon: 'views', label: 'Total Property Views', value: totals.views, delta: 18.5, hint: 'Showing properties ranked by views' },
    { id: 'unique', tone: 'green', icon: 'users', label: 'Unique Visitors', value: totals.unique, delta: 12.3, hint: 'Showing properties ranked by unique visitors' },
    { id: 'time', tone: 'purple', icon: 'clock', label: 'Avg. Time on Listing', value: totals.avgTime, delta: 8.7, hint: 'Showing high-engagement listings' },
    { id: 'matches', tone: 'orange', icon: 'target', label: 'Buy Box Matches', value: totals.matches, delta: 15.2, hint: 'Filtered to listings with buy box matches' },
    { id: 'saves', tone: 'gold', icon: 'heart', label: 'Saved Properties', value: totals.saves, delta: 21.4, hint: 'Filtered to listings with saves' },
    { id: 'leads', tone: 'pink', icon: 'leads', label: 'Contact Requests / Leads', value: totals.leads, delta: 6.3, hint: 'Filtered to listings with leads or offers' },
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
            <span className="um-kpi-delta up">+{k.delta}% vs last 7 days</span>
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
            <h4>🏆 Top Viewed Today</h4>
            <p>Highest traffic listings</p>
            {topViewed.length ? topViewed.map((p) => (
              <button key={p._id} type="button" className="pv-list-row" onClick={() => { setDrawer(p); setDrawerTab('overview') }}>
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
            <h4>🔥 Hot Listings Today</h4>
            <p>Saves + buy box engagement</p>
            {hotListings.length ? hotListings.map((p) => (
              <button key={p._id} type="button" className="pv-list-row" onClick={() => { setDrawer(p); setDrawerTab('overview') }}>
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
              onClick={() => ins.prop && (setDrawer(ins.prop), setDrawerTab('overview'))}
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
                  setDrawerTab('overview')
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
                <th className="pv-col-heat">Heat</th>
                <th className="pv-col-num">Views</th>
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
                <tr><td colSpan={11}><div className="um-skel" style={{ height: 40, margin: 8 }} /></td></tr>
              ) : error ? (
                <tr><td colSpan={11}><div className="um-empty">{error.message || 'Failed to load'}</div></td></tr>
              ) : pageItems.length === 0 ? (
                <tr><td colSpan={11}><div className="um-empty"><strong>No properties match</strong></div></td></tr>
              ) : (
                pageItems.map((p) => (
                  <tr
                    key={p._id}
                    className={`${selected.has(p._id) ? 'is-selected' : ''} ${drawer?._id === p._id ? 'is-open' : ''}`}
                    onClick={() => { setDrawer(p); setDrawerTab('overview') }}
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
                    <td className="pv-col-num"><span className="um-num">{Number(p.engagement.saves).toLocaleString()}</span></td>
                    <td className="pv-col-num"><span className="um-num">{Number(p.engagement.offers).toLocaleString()}</span></td>
                    <td className="pv-col-time"><span className="um-muted">{p.engagement.avgTime}</span></td>
                    <td className="pv-col-date"><span className="um-muted">{timeAgo(p.updatedAt)}</span></td>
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
          <aside className="um-drawer" style={{ width: 'min(480px, 100vw)' }} role="dialog">
            <div className="um-drawer-head">
              <div className="um-drawer-head-copy">
                <h3>{drawer.title || 'Property'}</h3>
                <p>{drawer.cityState}</p>
              </div>
              <button type="button" className="um-drawer-close" onClick={() => setDrawer(null)}>×</button>
            </div>

            <div className="um-drawer-tabs">
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'viewers', label: 'Who Viewed' },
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
                    <div className="um-kv-row"><span>Heat Score</span><b>{drawer.heat}</b></div>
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
                  <h4 className="um-section-title">Who Viewed This Property?</h4>
                  {viewersLoading ? (
                    <div className="um-empty">Loading viewers…</div>
                  ) : viewers.length === 0 ? (
                    <div className="um-empty">
                      <strong>No identified viewers yet</strong>
                      Buyer view events will appear here when tracked
                    </div>
                  ) : (
                    viewers.map((v, i) => (
                      <div className="pv-viewer-row" key={v._id || i}>
                        <div className="pv-viewer-main">
                          <div className="pv-viewer-top">
                            <div>
                              <div className="um-user-cell">
                                {v.user?.imgUrl
                                  ? <img className="um-avatar" src={v.user.imgUrl} alt="" />
                                  : <span className="um-avatar">{(v.name || '?').charAt(0).toUpperCase()}</span>}
                                <div className="um-user-copy">
                                  <strong>{v.name}</strong>
                                  <span>{v.email}</span>
                                </div>
                              </div>
                              <div className="pv-viewer-meta">
                                {v.phone && <span className="pv-chip">{v.phone}</span>}
                                <span className="pv-chip loc">📍 Location: {v.location || '—'}</span>
                                <span className="pv-chip">🕒 {timeAgo(v.lastViewedAt)}</span>
                                <span className="pv-chip">👀 {v.viewCount} visits</span>
                                <span className={`pv-chip ${v.saved ? 'yes' : 'no'}`}>❤️ Saved {v.saved ? 'Yes' : 'No'}</span>
                                <span className={`pv-chip ${v.buyBox ? 'yes' : 'no'}`}>🤝 Buy Box {v.buyBox ? 'Yes' : 'No'}</span>
                                <span className={`pv-chip ${v.contacted ? 'yes' : 'no'}`}>💬 Contacted {v.contacted ? 'Yes' : 'No'}</span>
                                <span className={`pv-chip ${v.offered ? 'yes' : 'no'}`}>💰 Offer {v.offered ? 'Yes' : 'No'}</span>
                              </div>
                              <div className="pv-viewer-actions">
                                {v.userId && (
                                  <button type="button" className="um-btn sm" onClick={() => navigate(`/admin/users/${v.userId}`)}>View Profile</button>
                                )}
                                {v.userId && (
                                  <button
                                    type="button"
                                    className="um-btn sm"
                                    onClick={() => navigate(`/admin/chats?user=${v.userId}`)}
                                  >
                                    Send Message
                                  </button>
                                )}
                                {v.email && v.email !== '—' && (
                                  <button type="button" className="um-btn sm" onClick={() => window.open(`mailto:${v.email}`)}>Send Email</button>
                                )}
                                <button
                                  type="button"
                                  className="um-btn sm"
                                  onClick={() => {
                                    const text = [v.name, v.email, v.phone, v.location].filter((x) => x && x !== '—').join(' · ')
                                    navigator.clipboard?.writeText(text)
                                    showToast('Contact copied')
                                  }}
                                >
                                  Copy Contact
                                </button>
                                <button
                                  type="button"
                                  className="um-btn sm"
                                  onClick={() => {
                                    const note = window.prompt('Internal note for this buyer', viewerNote[v._id] || '')
                                    if (note == null) return
                                    const trimmed = note.trim()
                                    setViewerNote((prev) => {
                                      const next = { ...prev }
                                      if (!trimmed) delete next[v._id]
                                      else next[v._id] = trimmed
                                      return next
                                    })
                                    showToast(trimmed ? 'Note saved' : 'Note removed')
                                  }}
                                >
                                  {viewerNote[v._id] ? 'Edit Note' : 'Add Note'}
                                </button>
                              </div>
                            </div>
                            <div className="pv-score" title="Interest score">{v.score}</div>
                          </div>
                          {viewerNote[v._id] && (
                            <div className="pv-viewer-note">
                              <div className="pv-viewer-note-head">
                                <em>Note</em>
                                <button
                                  type="button"
                                  className="pv-viewer-note-delete"
                                  onClick={() => {
                                    setViewerNote((prev) => {
                                      const next = { ...prev }
                                      delete next[v._id]
                                      return next
                                    })
                                    showToast('Note deleted')
                                  }}
                                >
                                  Delete
                                </button>
                              </div>
                              <p>{viewerNote[v._id]}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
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

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminViews
