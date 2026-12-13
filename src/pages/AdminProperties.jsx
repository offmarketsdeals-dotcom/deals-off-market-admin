import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  useAdminProperties,
  useAdminUsers,
  useAdminPropertyInsights,
  useAdminPropertyViewers,
  useAdminPropertyQuestions,
  useAdminPropertyOffers,
  useAdminControlCenter,
  useUpdateAdminProperty,
  useDeleteAdminProperty,
  useDuplicateAdminProperty,
} from '../hooks/useAdminQueries'
import AdminPropertiesTable from '../components/Tables/AdminPropertiesTable'
import config from '../api/config'
import {
  enrichProperty,
  getPropertyMeta,
  setPropertyMeta,
  cachePropertyMetrics,
  formatMoney,
  formatDate,
  listingTypeLabel,
  publicPropertyUrl,
  trend7d,
} from '../utils/propertyAdmin'
import { Select } from '../components/ui'
import './AdminUsers.css'
import './AdminProperties.css'

const ICONS = {
  home: <><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" /><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" /><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" /><path d="M10 6h4" /><path d="M10 10h4" /><path d="M10 14h4" /><path d="M10 18h4" /></>,
  active: <><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" /><path d="m9 12 2 2 4-4" /></>,
  contract: <><path d="M20 19.5v.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8.5L18 5.5" /><path d="M8 18h1" /><path d="M18.42 9.61a2.1 2.1 0 1 1 2.97 2.97L16.95 17 13 18l.99-3.95 4.43-4.44Z" /></>,
  sold: <><circle cx="12" cy="12" r="10" /><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" /><path d="M12 18V6" /></>,
  views: <><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>,
  leads: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
  search: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></>,
  plus: <><path d="M5 12h14" /><path d="M12 5v14" /></>,
  refresh: <><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /></>,
  sliders: <><line x1="21" x2="14" y1="4" y2="4" /><line x1="10" x2="3" y1="4" y2="4" /><line x1="21" x2="12" y1="12" y2="12" /><line x1="8" x2="3" y1="12" y2="12" /><line x1="21" x2="16" y1="20" y2="20" /><line x1="12" x2="3" y1="20" y2="20" /><line x1="14" x2="14" y1="2" y2="6" /><line x1="8" x2="8" y1="10" y2="14" /><line x1="16" x2="16" y1="18" y2="22" /></>,
  arrowLeft: <><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></>,
  arrowRight: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
  x: <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>,
  chart: <><path d="M3 3v18h18" /><path d="M18 17V9" /><path d="M13 17V5" /><path d="M8 17v-3" /></>,
  house: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /><path d="M9 20v-6h6v6" /></>,
}

const Icon = ({ name, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
)

const STATUS_PILLS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'under_contract', label: 'Under Contract' },
  { id: 'sold', label: 'Sold' },
  { id: 'pending', label: 'Pending Approval' },
  { id: 'paused', label: 'Paused' },
]

const statusFromSearch = (params) => {
  const status = params.get('status')
  return STATUS_PILLS.some((s) => s.id === status) ? status : 'all'
}

const AdminProperties = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(8)
  const [search, setSearch] = useState('')
  const [statusPill, setStatusPill] = useState(() => statusFromSearch(searchParams))
  const [filters, setFilters] = useState({
    type: 'all',
    listingType: 'all',
    featured: 'all',
    beds: 'all',
    baths: 'all',
    state: 'all',
    seller: 'all',
    priceMin: '',
    priceMax: '',
    listed: 'all',
  })
  const [showMore, setShowMore] = useState(false)
  const [selected, setSelected] = useState(() => new Set())
  const [drawer, setDrawer] = useState(null)
  const [drawerTab, setDrawerTab] = useState('overview')
  const [metaTick, setMetaTick] = useState(0)
  const [toast, setToast] = useState('')

  const queryClient = useQueryClient()
  const { error, refetch, isFetching } = useAdminProperties(1, 10)
  const { data: allData, isLoading, refetch: refetchAll } = useAdminProperties(1, 1000)
  const { data: usersData } = useAdminUsers(1, 1000)
  const { data: ccData } = useAdminControlCenter()
  const { data: insightsData, isLoading: insightsLoading } = useAdminPropertyInsights(drawer?._id)
  const { data: viewersData, isLoading: viewersLoading } = useAdminPropertyViewers(drawer?._id, !!drawer)
  const { data: questionsData } = useAdminPropertyQuestions(drawer?._id, !!drawer)
  const { data: offersData } = useAdminPropertyOffers(drawer?._id, !!drawer)
  const updatePropertyMutation = useUpdateAdminProperty()
  const deletePropertyMutation = useDeleteAdminProperty()
  const duplicatePropertyMutation = useDuplicateAdminProperty()

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2800)
  }

  const patchPropertyCache = (propertyId, patch) => {
    const id = String(propertyId)
    queryClient.setQueriesData({ queryKey: ['admin', 'properties'] }, (old) => {
      if (!old?.data || !Array.isArray(old.data)) return old
      return {
        ...old,
        data: old.data.map((p) => (String(p._id) === id ? { ...p, ...patch } : p)),
      }
    })
    queryClient.setQueriesData({ queryKey: ['admin', 'views'] }, (old) => {
      if (!old?.data || !Array.isArray(old.data)) return old
      return {
        ...old,
        data: old.data.map((p) => (String(p._id) === id ? { ...p, ...patch } : p)),
      }
    })
    setMetaTick((t) => t + 1)
    setDrawer((d) => (d && String(d._id) === id ? { ...d, ...patch } : d))
  }

  const usersById = useMemo(() => {
    const map = {}
    ;(usersData?.data || []).forEach((u) => { map[String(u._id)] = u })
    return map
  }, [usersData])

  const enriched = useMemo(() => {
    void metaTick
    return (allData?.data || []).map((p) =>
      enrichProperty(p, {
        owner: usersById[String(p.user)] || null,
        meta: getPropertyMeta(p._id),
      })
    )
  }, [allData, usersById, metaTick])

  useEffect(() => {
    const stats = insightsData?.data?.stats
    if (!drawer?._id || !stats) return
    cachePropertyMetrics(drawer._id, {
      totalViews: stats.totalViews,
      uniqueViewers: stats.uniqueViewers,
      saves: stats.saves,
      leads: stats.questions,
      offers: stats.offers,
    })
    setMetaTick((t) => t + 1)
  }, [insightsData, drawer?._id])

  const stats = useMemo(() => {
    const active = enriched.filter((p) => p.displayStatus === 'active').length
    const under = enriched.filter((p) => p.displayStatus === 'under_contract').length
    const sold = enriched.filter((p) => p.displayStatus === 'sold').length
    const pending = enriched.filter((p) => p.displayStatus === 'pending').length
    const paused = enriched.filter((p) => p.displayStatus === 'paused').length
    const totalViews = enriched.reduce((s, p) => s + (p.engagement?.views || 0), 0)
    const totalLeads = enriched.reduce((s, p) => s + (p.engagement?.leads || 0), 0)
    return {
      total: allData?.meta?.count ?? enriched.length,
      active, under, sold, pending, paused, totalViews, totalLeads,
      totalDelta: trend7d(enriched),
      activeDelta: null, // week-over-week change is not computed for these, so none is shown
      underDelta: null,
      soldDelta: null,
      viewsDelta: null,
      leadsDelta: null,
    }
  }, [enriched, allData])

  const states = useMemo(() => {
    const set = new Set(enriched.map((p) => p.location?.address?.state).filter(Boolean))
    return [...set].sort()
  }, [enriched])

  const sellers = useMemo(() => {
    const map = new Map()
    enriched.forEach((p) => {
      if (p.owner) map.set(String(p.owner._id), p.owner)
    })
    return [...map.values()].sort((a, b) => String(a.name || '').localeCompare(b.name || ''))
  }, [enriched])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const now = Date.now()
    return enriched.filter((p) => {
      if (statusPill !== 'all' && p.displayStatus !== statusPill) return false

      if (q) {
        const a = p.location?.address || {}
        const hay = [
          p.title, p._id, p.owner?.name, p.owner?.email,
          a.streetAddress, a.city, a.state, a.zipCode, a.country,
        ].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }

      if (filters.listingType !== 'all' && p.listingType !== filters.listingType) return false
      if (filters.featured === 'yes' && !p.featured) return false
      if (filters.featured === 'no' && p.featured) return false
      if (filters.state !== 'all' && p.location?.address?.state !== filters.state) return false
      if (filters.seller !== 'all' && String(p.ownerId) !== filters.seller) return false
      if (filters.beds !== 'all' && Number(p.bedrooms) < Number(filters.beds)) return false
      if (filters.baths !== 'all' && Number(p.bathrooms) < Number(filters.baths)) return false
      if (filters.priceMin && Number(p.price) < Number(filters.priceMin)) return false
      if (filters.priceMax && Number(p.price) > Number(filters.priceMax)) return false

      if (filters.listed !== 'all' && p.createdAt) {
        const age = now - new Date(p.createdAt).getTime()
        const day = 86400000
        if (filters.listed === '7d' && age > 7 * day) return false
        if (filters.listed === '30d' && age > 30 * day) return false
        if (filters.listed === '90d' && age > 90 * day) return false
      }

      return true
    })
  }, [enriched, search, statusPill, filters])

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize) || 1)
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => { setPage(1) }, [search, statusPill, filters, pageSize])

  useEffect(() => {
    setStatusPill(statusFromSearch(searchParams))
  }, [searchParams])

  // Deep-link from Insights "Edit Property" → open that listing in the drawer.
  useEffect(() => {
    const highlight = searchParams.get('highlight')
    if (!highlight || !enriched.length) return
    const match = enriched.find((p) => String(p._id) === String(highlight))
    if (!match) return
    setDrawer(match)
    setDrawerTab('overview')
    const next = new URLSearchParams(searchParams)
    next.delete('highlight')
    setSearchParams(next, { replace: true })
  }, [enriched, searchParams, setSearchParams])

  const selectStatus = (id) => {
    const next = new URLSearchParams(searchParams)
    if (!id || id === 'all') next.delete('status')
    else next.set('status', id)
    setSearchParams(next, { replace: true })
  }
  useEffect(() => { if (page > pages) setPage(pages) }, [page, pages])

  useEffect(() => {
    if (!drawer) return
    const fresh = enriched.find((p) => p._id === drawer._id)
    if (fresh) setDrawer(fresh)
  }, [enriched]) // eslint-disable-line react-hooks/exhaustive-deps

  const resetFilters = () => {
    setSearch('')
    setFilters({
      type: 'all', listingType: 'all', featured: 'all', beds: 'all', baths: 'all',
      state: 'all', seller: 'all', priceMin: '', priceMax: '', listed: 'all',
    })
    selectStatus('all')
  }

  const setFilter = (k, v) => setFilters((f) => ({ ...f, [k]: v }))

  const toggle = (id) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = (checked) => {
    setSelected((prev) => {
      const next = new Set(prev)
      pageItems.forEach((p) => (checked ? next.add(p._id) : next.delete(p._id)))
      return next
    })
  }

  const selectedList = useMemo(() => enriched.filter((p) => selected.has(p._id)), [enriched, selected])

  const exportCsv = (list) => {
    const rows = [
      ['Title', 'Address', 'Seller', 'Price', 'Status', 'Type', 'Views', 'Saves', 'Matches', 'Leads', 'Offers', 'Listed'],
      ...list.map((p) => [
        p.title, p.address, p.owner?.name || '', p.price, p.displayStatus, p.listingType,
        p.engagement.views, p.engagement.saves, p.engagement.matches, p.engagement.leads, p.engagement.offers,
        formatDate(p.createdAt),
      ]),
    ]
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `properties-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exported ${list.length} properties`)
  }

  const applyPropertyPatch = async (list, payload, successMsg) => {
    const items = Array.isArray(list) ? list : [list]
    try {
      await Promise.all(
        items.map(async (p) => {
          const res = await updatePropertyMutation.mutateAsync({ propertyId: p._id, ...payload })
          patchPropertyCache(p._id, res?.data || payload)
          setPropertyMeta(p._id, {
            featured: (res?.data?.featured ?? payload.featured) ?? undefined,
            adminStatus: (res?.data?.adminStatus ?? payload.adminStatus) === 'ok'
              ? null
              : (res?.data?.adminStatus ?? payload.adminStatus),
          })
        })
      )
      showToast(successMsg)
      setSelected(new Set())
    } catch (e) {
      showToast(e?.message || 'Could not update listing')
    }
  }

  const bulkStatus = (adminStatus) => {
    applyPropertyPatch(
      selectedList,
      { adminStatus: adminStatus || 'ok' },
      `${selectedList.length} listings updated`
    )
  }

  const handleAction = (actionId, property) => {
    switch (actionId) {
      case 'view':
        window.open(publicPropertyUrl(config.weburl, property._id), '_blank', 'noopener,noreferrer')
        break
      case 'edit':
        setDrawer(property)
        showToast('Drawer open — use marketplace seller tools for full field edits')
        break
      case 'feature':
        applyPropertyPatch(
          property,
          { featured: !property.featured },
          property.featured ? 'Removed featured highlight' : 'Listing featured'
        )
        break
      case 'pause':
        applyPropertyPatch(
          property,
          { adminStatus: property.displayStatus === 'paused' ? 'ok' : 'paused' },
          property.displayStatus === 'paused' ? 'Listing unpaused' : 'Listing paused'
        )
        break
      case 'approve':
        applyPropertyPatch(property, { adminStatus: 'ok' }, 'Listing approved')
        break
      case 'reject':
        applyPropertyPatch(property, { adminStatus: 'rejected' }, 'Listing rejected')
        break
      case 'link':
        navigator.clipboard?.writeText(publicPropertyUrl(config.weburl, property._id))
        showToast('Public link copied')
        break
      case 'seller':
        if (property.ownerId) navigate(`/admin/users/${property.ownerId}`)
        else showToast('No seller linked')
        break
      case 'duplicate':
        duplicatePropertyMutation
          .mutateAsync(property._id)
          .then(() => {
            refetchAll()
            showToast('Listing duplicated')
          })
          .catch((e) => showToast(e?.message || 'Could not duplicate'))
        break
      case 'delete':
        if (!window.confirm(`Delete “${property.title || 'this listing'}”? This cannot be undone.`)) break
        deletePropertyMutation
          .mutateAsync(property._id)
          .then(() => {
            queryClient.setQueriesData({ queryKey: ['admin', 'properties'] }, (old) => {
              if (!old?.data) return old
              return {
                ...old,
                data: old.data.filter((p) => String(p._id) !== String(property._id)),
              }
            })
            if (drawer && String(drawer._id) === String(property._id)) setDrawer(null)
            showToast('Listing deleted')
          })
          .catch((e) => showToast(e?.message || 'Could not delete'))
        break
      case 'insights':
        navigate(`/admin/properties/${property._id}/insights`)
        break
      default:
        showToast('Action recorded')
    }
  }

  const drawerIdx = drawer ? filtered.findIndex((p) => p._id === drawer._id) : -1
  const liveStats = insightsData?.data?.stats
  const drawerEng = liveStats
    ? {
        views: liveStats.totalViews ?? drawer?.engagement?.views,
        unique: liveStats.uniqueViewers ?? drawer?.engagement?.unique,
        saves: liveStats.saves ?? 0,
        leads: liveStats.questions ?? 0,
        offers: liveStats.offers ?? 0,
        matches: null, // not measured on this page; see Property Views for real match counts
      }
    : drawer?.engagement

  const kpis = [
    { tone: 'sky', icon: 'home', label: 'Total Properties', value: stats.total, delta: stats.totalDelta, status: 'all' },
    { tone: 'violet', icon: 'active', label: 'Active Properties', value: stats.active, sub: 'Live on marketplace', status: 'active' },
    { tone: 'emerald', icon: 'contract', label: 'Under Contract', value: stats.under, sub: 'Escrow in progress', status: 'under_contract' },
    { tone: 'amber', icon: 'sold', label: 'Sold Properties', value: stats.sold, sub: 'Closed deals', status: 'sold', emphasize: true },
    { tone: 'cyan', icon: 'views', label: 'Total Views', value: stats.totalViews, sub: 'Across all listings' },
    { tone: 'rose', icon: 'leads', label: 'Total Inquiries', value: stats.totalLeads, sub: 'Buyer messages' },
  ]

  const pillCounts = {
    all: stats.total,
    active: stats.active,
    under_contract: stats.under,
    sold: stats.sold,
    pending: stats.pending,
    paused: stats.paused,
  }

  void ccData

  return (
    <div className="um pm-page">
      <header className="pm-head">
        <div>
          <h1>All Properties</h1>
          <p>Manage marketplace listings, sellers, and performance.</p>
        </div>
        <div className="pm-head-actions">
          <button
            type="button"
            className={`pm-btn${isFetching || isLoading ? ' spinning' : ''}`}
            onClick={() => { refetch(); refetchAll() }}
            disabled={isFetching || isLoading}
          >
            <Icon name="refresh" size={14} />
            Refresh
          </button>
          <button type="button" className="pm-btn" onClick={() => exportCsv(filtered)}>
            <Icon name="download" size={14} /> Export
          </button>
          <button
            type="button"
            className="pm-btn gold"
            onClick={() => showToast('Sellers create listings in the main app. Use Login as User on a seller profile to list for them.')}
          >
            <Icon name="plus" size={14} /> How to add a listing
          </button>
        </div>
      </header>

      <section className="pm-kpis" aria-label="Properties Summary Metrics">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            className={`pm-kpi k-${k.tone}${k.emphasize ? ' emphasize' : ''}${k.status && statusPill === k.status ? ' active' : ''}${k.status ? ' is-link' : ''}`}
            onClick={k.status ? () => selectStatus(k.status) : undefined}
            disabled={!k.status}
          >
            <span className="pm-kpi-head">
              <span className="pm-kpi-label">{k.label}</span>
              <span className="pm-kpi-icon"><Icon name={k.icon} size={14} /></span>
            </span>
            <span className="pm-kpi-value">{isLoading ? '…' : Number(k.value).toLocaleString()}</span>
            {k.delta != null ? (
              <span className={`pm-kpi-delta${k.delta >= 0 ? ' up' : ' down'}`}>
                {k.delta >= 0 ? '+' : ''}{k.delta}% vs last 7 days
              </span>
            ) : k.sub ? (
              <span className="pm-kpi-sub">{k.sub}</span>
            ) : null}
          </button>
        ))}
      </section>

      <section className="pm-toolbar pm-surface-card" aria-label="Search and Status Filters">
        <div className="pm-search-row">
          <div className="pm-search">
            <Icon name="search" size={16} />
            <input
              type="search"
              placeholder="Search by address, property ID, seller, city, or ZIP.."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="button" className="pm-btn pm-more-btn" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore}>
            <Icon name="sliders" size={14} />
            More Filters
          </button>
        </div>

        <div className={`pm-more-filters${showMore ? '' : ' is-hidden'}`}>
          <Select className="um-select" value={filters.listingType} onChange={(e) => setFilter('listingType', e.target.value)}>
            <option value="all">All Listing Types</option>
            <option value="featured">Featured</option>
            <option value="premium">Premium</option>
            <option value="exclusive">Exclusive Off-Market</option>
            <option value="standard">Standard</option>
          </Select>
          <Select className="um-select" value={filters.featured} onChange={(e) => setFilter('featured', e.target.value)}>
            <option value="all">Featured</option>
            <option value="yes">Featured only</option>
            <option value="no">Not featured</option>
          </Select>
          <Select className="um-select" value={filters.beds} onChange={(e) => setFilter('beds', e.target.value)}>
            <option value="all">Bedrooms</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+ beds</option>)}
          </Select>
          <Select className="um-select" value={filters.baths} onChange={(e) => setFilter('baths', e.target.value)}>
            <option value="all">Bathrooms</option>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+ baths</option>)}
          </Select>
          <Select className="um-select" value={filters.state} onChange={(e) => setFilter('state', e.target.value)}>
            <option value="all">All States</option>
            {states.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Select className="um-select" value={filters.seller} onChange={(e) => setFilter('seller', e.target.value)}>
            <option value="all">All Sellers</option>
            {sellers.map((s) => <option key={s._id} value={s._id}>{s.name || s.email}</option>)}
          </Select>
          <Select className="um-select" value={filters.listed} onChange={(e) => setFilter('listed', e.target.value)}>
            <option value="all">Date Listed</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </Select>
          <input className="um-select pm-price-input" type="number" placeholder="Min $" value={filters.priceMin} onChange={(e) => setFilter('priceMin', e.target.value)} />
          <input className="um-select pm-price-input" type="number" placeholder="Max $" value={filters.priceMax} onChange={(e) => setFilter('priceMax', e.target.value)} />
          <button type="button" className="pm-reset" onClick={resetFilters}>Reset Filters</button>
        </div>

        <div className="pm-pills">
          {STATUS_PILLS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`pm-pill${statusPill === s.id ? ' active' : ''}`}
              onClick={() => selectStatus(s.id)}
            >
              {s.label}
              <span className="count">{pillCounts[s.id] ?? 0}</span>
            </button>
          ))}
        </div>
      </section>

      {selected.size > 0 && (
        <div className="um-bulk">
          <strong>{selected.size} selected</strong>
          <div className="um-bulk-actions">
            <button type="button" className="um-btn sm" onClick={() => bulkStatus(null)}>Approve</button>
            <button type="button" className="um-btn sm" onClick={() => applyPropertyPatch(selectedList, { featured: true }, 'Featured selected listings')}>Feature</button>
            <button type="button" className="um-btn sm" onClick={() => bulkStatus('paused')}>Pause</button>
            <button type="button" className="um-btn sm" onClick={() => bulkStatus('rejected')}>Reject</button>
            <button type="button" className="um-btn sm" onClick={() => exportCsv(selectedList)}>Export</button>
            <button
              type="button"
              className="um-btn sm danger"
              onClick={async () => {
                if (!window.confirm(`Delete ${selectedList.length} listing(s)? This cannot be undone.`)) return
                try {
                  await Promise.all(selectedList.map((p) => deletePropertyMutation.mutateAsync(p._id)))
                  queryClient.setQueriesData({ queryKey: ['admin', 'properties'] }, (old) => {
                    if (!old?.data) return old
                    const ids = new Set(selectedList.map((p) => String(p._id)))
                    return { ...old, data: old.data.filter((p) => !ids.has(String(p._id))) }
                  })
                  setSelected(new Set())
                  showToast('Listings deleted')
                } catch (e) {
                  showToast(e?.message || 'Could not delete')
                }
              }}
            >
              Delete
            </button>
            <button type="button" className="um-btn sm ghost" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        </div>
      )}

      <AdminPropertiesTable
        properties={pageItems}
        loading={isLoading}
        error={error}
        selected={selected}
        onToggle={toggle}
        onToggleAll={toggleAll}
        page={page}
        pages={pages}
        total={filtered.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(n) => { setPageSize(n); setPage(1) }}
        onRowClick={(p) => { setDrawer(p); setDrawerTab('overview') }}
        openId={drawer?._id}
        onAction={handleAction}
        onSellerClick={(id) => navigate(`/admin/users/${id}`)}
      />

      {drawer && (
        <>
          <div className="um-drawer-backdrop" onClick={() => setDrawer(null)} />
          <aside className="um-drawer pm-drawer" role="dialog" aria-label="Property details">
            <div className="um-drawer-nav">
              <button
                type="button"
                disabled={drawerIdx <= 0}
                onClick={() => {
                  if (drawerIdx > 0) { setDrawer(filtered[drawerIdx - 1]); setDrawerTab('overview') }
                }}
              >
                <Icon name="arrowLeft" size={14} /> Prev
              </button>
              <span className="pm-drawer-index">
                {drawerIdx >= 0
                  ? `${statusPill === 'sold' ? 'Sold Listing' : 'Listing'} ${drawerIdx + 1} of ${filtered.length}`
                  : 'Listing'}
              </span>
              <button
                type="button"
                disabled={drawerIdx < 0 || drawerIdx >= filtered.length - 1}
                onClick={() => {
                  if (drawerIdx >= 0 && drawerIdx < filtered.length - 1) { setDrawer(filtered[drawerIdx + 1]); setDrawerTab('overview') }
                }}
              >
                Next <Icon name="arrowRight" size={14} />
              </button>
            </div>

            <div className="um-drawer-head">
              <div className="um-drawer-head-copy">
                <h3>Property Details</h3>
                <p>{drawer.cityState || drawer.address}</p>
              </div>
              <button type="button" className="um-drawer-close" onClick={() => setDrawer(null)} aria-label="Close property details">
                <Icon name="x" size={20} />
              </button>
            </div>

            <div className="um-drawer-tabs um-drawer-tabs-line">
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'analytics', label: 'Analytics' },
                { id: 'viewers', label: 'Viewers' },
                { id: 'messages', label: 'Messages' },
                { id: 'offers', label: 'Offers' },
                { id: 'activity', label: 'Activity' },
                { id: 'seller', label: 'Seller' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={drawerTab === t.id ? 'active' : ''}
                  onClick={() => setDrawerTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="um-drawer-body">
              {drawerTab === 'overview' && (
                <>
                  <div className={`pm-hero st-${drawer.displayStatus}`}>
                    <div className="pm-hero-icon">
                      {drawer.image ? <img src={drawer.image} alt="" /> : <Icon name="house" size={26} />}
                    </div>
                    <div className="pm-hero-copy">
                      <div className="pm-hero-chips">
                        <span className={`pm-hero-status ${drawer.displayStatus}`}>{String(drawer.displayStatus).replace(/_/g, ' ')}</span>
                        <span className="pm-hero-type">{listingTypeLabel(drawer.listingType)}</span>
                      </div>
                      <h3>{drawer.title || 'Untitled'}</h3>
                      <div className="pm-price">{formatMoney(drawer.price)}</div>
                      <div className="pm-hero-loc">{drawer.cityState || drawer.address}</div>
                    </div>
                  </div>

                  <div className="pm-drawer-stats">
                    {[
                      { tone: 'blue', label: 'Views', value: drawerEng?.views, insight: 'views' },
                      { tone: 'pink', label: 'Saved', value: drawerEng?.saves, insight: 'saves' },
                      { tone: 'green', label: 'Buy Box Matches', value: drawerEng?.matches, insight: 'views' },
                      { tone: 'orange', label: 'Offers', value: drawerEng?.offers, insight: 'offers' },
                      { tone: 'purple', label: 'Inquiries', value: drawerEng?.leads, insight: 'questions' },
                      { tone: 'cyan', label: 'Unique Visitors', value: drawerEng?.unique, insight: 'views' },
                    ].map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        className={`pm-drawer-stat t-${s.tone}`}
                        title={`Open ${s.label} analytics`}
                        onClick={() => navigate(`/admin/properties/${drawer._id}/insights?tab=${s.insight}`)}
                      >
                        <strong>{insightsLoading && !liveStats ? '…' : (s.value == null ? 'N/A' : Number(s.value || 0).toLocaleString())}</strong>
                        <em>{s.label}</em>
                      </button>
                    ))}
                  </div>

                  {drawer.owner && (
                    <div className="pm-section">
                      <h4 className="um-section-title">Seller</h4>
                      <div className="pm-seller-card">
                        {drawer.owner.imgUrl ? (
                          <img className="um-avatar" src={drawer.owner.imgUrl} alt="" />
                        ) : (
                          <span className="um-avatar">{(drawer.owner.name || '?').charAt(0).toUpperCase()}</span>
                        )}
                        <div className="um-user-copy">
                          <strong>{drawer.owner.name || 'Unknown'}</strong>
                          <span>{drawer.owner.email}</span>
                        </div>
                        <button type="button" className="um-btn sm" onClick={() => navigate(`/admin/users/${drawer.owner._id}`)}>
                          View Profile
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="pm-section">
                    <h4 className="um-section-title">Listing Info</h4>
                    <div className="um-kv">
                      {[
                        ['Listing Type', listingTypeLabel(drawer.listingType)],
                        ['Date Listed', formatDate(drawer.createdAt)],
                        ['Days on Market', drawer.createdAt ? `${Math.max(0, Math.floor(((drawer.displayStatus === 'sold' && drawer.updatedAt ? new Date(drawer.updatedAt).getTime() : Date.now()) - new Date(drawer.createdAt).getTime()) / 86400000))} days${drawer.displayStatus === 'sold' ? ' (until sold)' : ''}` : '—'],
                        ['Beds / Baths', `${drawer.bedrooms ?? '—'} / ${drawer.bathrooms ?? '—'}`],
                        ['Sqft', drawer.area >= 300 ? Number(drawer.area).toLocaleString() : '—'],
                        ['Price / Sqft', drawer.area >= 300 && drawer.price ? formatMoney(Math.round(drawer.price / drawer.area)) : '—'],
                        ['Last Updated', formatDate(drawer.updatedAt, true)],
                        ['Property ID', drawer._id],
                      ].map(([k, v]) => (
                        <div className="um-kv-row" key={k}><span>{k}</span><b className={k === 'Property ID' ? 'mono' : undefined}>{v}</b></div>
                      ))}
                    </div>
                  </div>

                  <div className="pm-section">
                    <h4 className="um-section-title">Admin Quick Actions</h4>
                    <div className="um-quick-grid">
                      <button type="button" onClick={() => handleAction('approve', drawer)}>Approve</button>
                      <button type="button" onClick={() => handleAction('feature', drawer)}>Feature Listing</button>
                      <button type="button" onClick={() => handleAction('pause', drawer)}>Pause / Off</button>
                      <button type="button" onClick={() => handleAction('insights', drawer)}>Full Analytics</button>
                      <button type="button" onClick={() => handleAction('link', drawer)}>Copy Link</button>
                      <button type="button" onClick={() => handleAction('view', drawer)}>View Public</button>
                    </div>
                  </div>
                </>
              )}

              {drawerTab === 'analytics' && (
                <>
                  <div className="pm-drawer-stats">
                    {[
                      { tone: 'blue', label: 'Total Views', value: liveStats?.totalViews },
                      { tone: 'green', label: 'Unique Visitors', value: liveStats?.uniqueViewers },
                      { tone: 'pink', label: 'Saved', value: liveStats?.saves },
                      { tone: 'orange', label: 'Buy Box Matches', value: drawerEng?.matches },
                      { tone: 'purple', label: 'Messages', value: liveStats?.conversations },
                      { tone: 'cyan', label: 'Offers', value: liveStats?.offers },
                    ].map((s) => (
                      <div key={s.label} className={`pm-drawer-stat t-${s.tone}`}>
                        <strong>{insightsLoading && !liveStats ? '…' : (s.value == null ? 'N/A' : Number(s.value || 0).toLocaleString())}</strong>
                        <em>{s.label}</em>
                      </div>
                    ))}
                  </div>
                  <button type="button" className="pm-btn gold" onClick={() => navigate(`/admin/properties/${drawer._id}/insights`)}>
                    Open Full Analytics
                  </button>
                </>
              )}

              {drawerTab === 'viewers' && (
                viewersLoading ? (
                  <div className="um-empty">Loading viewers…</div>
                ) : (viewersData?.data?.viewers || []).length === 0 ? (
                  <div className="um-empty">No identified viewers yet</div>
                ) : (
                  <div className="up-list">
                    {(viewersData?.data?.viewers || []).slice(0, 20).map((v) => {
                      const u = v.user || {}
                      return (
                        <div key={v._id} className="up-list-row" style={{ cursor: 'default' }}>
                          <div className="um-user-cell">
                            {u.imgUrl ? <img className="um-avatar" src={u.imgUrl} alt="" /> : <span className="um-avatar">{(u.name || '?').charAt(0)}</span>}
                            <div className="um-user-copy">
                              <strong>{u.name || 'Anonymous'}</strong>
                              <span>{u.email || v.city || '—'}</span>
                            </div>
                          </div>
                          <span className="um-num">{v.viewCount || 1}×</span>
                          {u._id && (
                            <button type="button" className="um-btn sm" onClick={() => navigate(`/admin/users/${u._id}`)}>Profile</button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )
              )}

              {drawerTab === 'messages' && (
                (questionsData?.data || []).length === 0 ? (
                  <div className="um-empty">No messages for this property</div>
                ) : (
                  <div className="up-list">
                    {(questionsData?.data || []).map((chat) => (
                      <div key={chat._id} className="up-list-row" style={{ cursor: 'default' }}>
                        <div>
                          <strong style={{ display: 'block', fontSize: 13 }}>{(chat.participants || []).map((p) => p.name).join(' ↔ ') || 'Conversation'}</strong>
                          <span className="um-muted">{chat.messages?.[0]?.content || `${chat.messageCount || 0} messages`}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}

              {drawerTab === 'offers' && (
                (offersData?.data || []).length === 0 ? (
                  <div className="um-empty">No offers submitted</div>
                ) : (
                  <div className="up-list">
                    {(offersData?.data || []).map((o, i) => (
                      <div key={i} className="up-list-row" style={{ cursor: 'default' }}>
                        <div>
                          <strong style={{ display: 'block', fontSize: 13 }}>{o.user?.name || 'Anonymous'}</strong>
                          <span className="um-muted">{o.kind === 'inquiry' ? 'Offer Inquiry' : 'Button Click'} · {new Date(o.at).toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}

              {drawerTab === 'activity' && (
                <div className="up-timeline">
                  <div className="up-tl-item">
                    <span className="up-tl-dot" />
                    <div><strong style={{ fontSize: 13 }}>Property listed</strong></div>
                    <span className="um-muted">{formatDate(drawer.createdAt)}</span>
                  </div>
                  {liveStats?.totalViews > 0 && (
                    <div className="up-tl-item">
                      <span className="up-tl-dot" />
                      <div><strong style={{ fontSize: 13 }}>{liveStats.totalViews} total views</strong></div>
                      <span className="um-muted">Accumulated</span>
                    </div>
                  )}
                  {liveStats?.saves > 0 && (
                    <div className="up-tl-item">
                      <span className="up-tl-dot" />
                      <div><strong style={{ fontSize: 13 }}>{liveStats.saves} saves</strong></div>
                      <span className="um-muted">Accumulated</span>
                    </div>
                  )}
                  {liveStats?.offers > 0 && (
                    <div className="up-tl-item">
                      <span className="up-tl-dot" />
                      <div><strong style={{ fontSize: 13 }}>{liveStats.offers} offers</strong></div>
                      <span className="um-muted">Accumulated</span>
                    </div>
                  )}
                </div>
              )}

              {drawerTab === 'seller' && (
                drawer.owner ? (
                  <div>
                    <div className="pm-seller-card">
                      {drawer.owner.imgUrl ? (
                        <img className="um-avatar" src={drawer.owner.imgUrl} alt="" />
                      ) : (
                        <span className="um-avatar">{(drawer.owner.name || '?').charAt(0).toUpperCase()}</span>
                      )}
                      <div className="um-user-copy">
                        <strong>{drawer.owner.name || 'Unknown'}</strong>
                        <span>{drawer.owner.email}</span>
                      </div>
                    </div>
                    <div className="um-kv" style={{ marginTop: 14 }}>
                      <div className="um-kv-row"><span>Phone</span><b>{drawer.owner.phone || '—'}</b></div>
                      <div className="um-kv-row"><span>Joined</span><b>{drawer.owner.createdAt ? new Date(drawer.owner.createdAt).toLocaleDateString() : '—'}</b></div>
                    </div>
                    <button type="button" className="um-btn" style={{ marginTop: 12 }} onClick={() => navigate(`/admin/users/${drawer.owner._id}`)}>
                      View Full Profile
                    </button>
                  </div>
                ) : (
                  <div className="um-empty">No seller info available</div>
                )
              )}
            </div>

            <div className="pm-drawer-foot">
              <button type="button" className="pm-btn" onClick={() => setDrawer(null)}>Close</button>
              <button type="button" className="pm-btn gold" onClick={() => navigate(`/admin/properties/${drawer._id}/insights`)}>
                <Icon name="chart" size={14} />
                Open Insights
              </button>
            </div>
          </aside>
        </>
      )}

      {toast && (
        <div className="um-toast pm-toast" role="status" aria-live="polite">
          <span className="pm-toast-dot" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}

export default AdminProperties
