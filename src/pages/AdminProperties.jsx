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
import './AdminUsers.css'
import './AdminProperties.css'

const ICONS = {
  home: <path d="M3 9.5 12 3l9 6.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5z" />,
  active: <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3" />,
  contract: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></>,
  sold: <><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></>,
  views: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  leads: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  search: <><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  refresh: <><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></>,
}

const Icon = ({ name, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
    { tone: 'blue', icon: 'home', label: 'Total Properties', value: stats.total, delta: stats.totalDelta },
    { tone: 'purple', icon: 'active', label: 'Active Properties', value: stats.active, delta: stats.activeDelta },
    { tone: 'green', icon: 'contract', label: 'Under Contract', value: stats.under, delta: stats.underDelta },
    { tone: 'orange', icon: 'sold', label: 'Sold Properties', value: stats.sold, delta: stats.soldDelta },
    { tone: 'cyan', icon: 'views', label: 'Total Views', value: stats.totalViews, delta: stats.viewsDelta },
    { tone: 'pink', icon: 'leads', label: 'Total Inquiries', value: stats.totalLeads, delta: stats.leadsDelta },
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
    <div className="um">
      <header className="um-head">
        <div>
          <h2>All Properties</h2>
          <p>Manage marketplace listings, sellers, and performance.</p>
        </div>
        <div className="um-head-actions">
          <button
            type="button"
            className={`um-btn${isFetching || isLoading ? ' spinning' : ''}`}
            onClick={() => { refetch(); refetchAll() }}
            disabled={isFetching || isLoading}
          >
            <Icon name="refresh" size={14} /> Refresh
          </button>
          <button type="button" className="um-btn" onClick={() => exportCsv(filtered)}>
            <Icon name="download" size={14} /> Export
          </button>
          <button type="button" className="um-btn primary" onClick={() => showToast('Add Property — sellers create listings from the main app')}>
            <Icon name="plus" size={14} /> Add Property
          </button>
        </div>
      </header>

      <div className="um-kpis">
        {kpis.map((k) => (
          <div key={k.label} className={`um-kpi t-${k.tone}`}>
            <div className="um-kpi-top">
              <span className="um-kpi-icon"><Icon name={k.icon} size={14} /></span>
              <span className="um-kpi-label">{k.label}</span>
            </div>
            <div className="um-kpi-value">
              {isLoading ? <span className="um-skel" style={{ width: 48, height: 24 }} /> : Number(k.value).toLocaleString()}
            </div>
            {k.delta != null && (
              <span className={`um-kpi-delta ${k.delta >= 0 ? 'up' : 'down'}`}>
                {k.delta >= 0 ? '+' : ''}{k.delta}% new additions vs prior 7 days
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="um-toolbar" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="um-search">
            <Icon name="search" size={15} />
            <input
              type="search"
              placeholder="Search by address, property ID, seller, city, or ZIP…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="button" className="um-btn sm" onClick={() => setShowMore((v) => !v)}>
            {showMore ? 'Hide Filters' : 'More Filters'}
          </button>
        </div>

        <div className="pm-pills" style={{ marginTop: 10 }}>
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

        <div className={`pm-more-filters${showMore ? '' : ' is-hidden'}`}>
          <select className="um-select" value={filters.listingType} onChange={(e) => setFilter('listingType', e.target.value)}>
            <option value="all">All Listing Types</option>
            <option value="featured">Featured</option>
            <option value="premium">Premium</option>
            <option value="exclusive">Exclusive Off-Market</option>
            <option value="standard">Standard</option>
          </select>
          <select className="um-select" value={filters.featured} onChange={(e) => setFilter('featured', e.target.value)}>
            <option value="all">Featured</option>
            <option value="yes">Featured only</option>
            <option value="no">Not featured</option>
          </select>
          <select className="um-select" value={filters.beds} onChange={(e) => setFilter('beds', e.target.value)}>
            <option value="all">Bedrooms</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+ beds</option>)}
          </select>
          <select className="um-select" value={filters.baths} onChange={(e) => setFilter('baths', e.target.value)}>
            <option value="all">Bathrooms</option>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+ baths</option>)}
          </select>
          <select className="um-select" value={filters.state} onChange={(e) => setFilter('state', e.target.value)}>
            <option value="all">All States</option>
            {states.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="um-select" value={filters.seller} onChange={(e) => setFilter('seller', e.target.value)}>
            <option value="all">All Sellers</option>
            {sellers.map((s) => <option key={s._id} value={s._id}>{s.name || s.email}</option>)}
          </select>
          <select className="um-select" value={filters.listed} onChange={(e) => setFilter('listed', e.target.value)}>
            <option value="all">Date Listed</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>
          <input className="um-select" style={{ width: 110 }} type="number" placeholder="Min $" value={filters.priceMin} onChange={(e) => setFilter('priceMin', e.target.value)} />
          <input className="um-select" style={{ width: 110 }} type="number" placeholder="Max $" value={filters.priceMax} onChange={(e) => setFilter('priceMax', e.target.value)} />
        </div>
      </div>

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
                disabled={filtered.findIndex((p) => p._id === drawer._id) <= 0}
                onClick={() => {
                  const idx = filtered.findIndex((p) => p._id === drawer._id)
                  if (idx > 0) { setDrawer(filtered[idx - 1]); setDrawerTab('overview') }
                }}
              >
                ← Prev
              </button>
              <button
                type="button"
                disabled={filtered.findIndex((p) => p._id === drawer._id) >= filtered.length - 1}
                onClick={() => {
                  const idx = filtered.findIndex((p) => p._id === drawer._id)
                  if (idx >= 0 && idx < filtered.length - 1) { setDrawer(filtered[idx + 1]); setDrawerTab('overview') }
                }}
              >
                Next →
              </button>
            </div>

            <div className="um-drawer-head">
              <div className="um-drawer-head-copy">
                <h3>Property Details</h3>
                <p>{drawer.cityState || drawer.address}</p>
              </div>
              <button type="button" className="um-drawer-close" onClick={() => setDrawer(null)}>×</button>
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
                  <div className="pm-drawer-media">
                    {drawer.image ? <img src={drawer.image} alt="" /> : <div className="ph">No photo</div>}
                  </div>

                  <div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                      <span className={`pm-status ${drawer.displayStatus}`}>{String(drawer.displayStatus).replace(/_/g, ' ')}</span>
                      <span className={`pm-type ${drawer.listingType}`}>{listingTypeLabel(drawer.listingType)}</span>
                    </div>
                    <strong style={{ fontSize: 17 }}>{drawer.title || 'Untitled'}</strong>
                    <div className="pm-price">{formatMoney(drawer.price)}</div>
                    <p className="um-muted" style={{ margin: 0 }}>{drawer.cityState || drawer.address}</p>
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
                    <div>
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

                  <div>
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
                        <div className="um-kv-row" key={k}><span>{k}</span><b>{v}</b></div>
                      ))}
                    </div>
                  </div>

                  <div>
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
                  <button type="button" className="um-btn primary" onClick={() => navigate(`/admin/properties/${drawer._id}/insights`)}>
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

            <div className="um-drawer-foot">
              <button type="button" className="um-btn" onClick={() => setDrawer(null)}>Close</button>
              <button type="button" className="um-btn primary" onClick={() => navigate(`/admin/properties/${drawer._id}/insights`)}>
                Open Insights
              </button>
            </div>
          </aside>
        </>
      )}

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminProperties
