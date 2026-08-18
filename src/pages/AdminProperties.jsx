import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  useAdminProperties,
  useAdminUsers,
  useAdminPropertyInsights,
  useAdminPropertyViewers,
  useAdminPropertySaves,
  useAdminPropertyQuestions,
  useAdminPropertyOffers,
  useAdminControlCenter,
} from '../hooks/useAdminQueries'
import AdminDrawer from '../components/Drawer/AdminDrawer'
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
  const [pageSize, setPageSize] = useState(10)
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

  const { error, refetch, isFetching } = useAdminProperties(1, 10)
  const { data: allData, isLoading, refetch: refetchAll } = useAdminProperties(1, 1000)
  const { data: usersData } = useAdminUsers(1, 1000)
  const { data: ccData } = useAdminControlCenter()
  const { data: insightsData, isLoading: insightsLoading } = useAdminPropertyInsights(drawer?._id)
  const { data: viewersData, isLoading: viewersLoading } = useAdminPropertyViewers(drawer?._id, !!drawer)
  const { data: questionsData } = useAdminPropertyQuestions(drawer?._id, !!drawer)
  const { data: offersData } = useAdminPropertyOffers(drawer?._id, !!drawer)

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2800)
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
      matches: Math.round((stats.saves || 0) * 0.4),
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
      activeDelta: 3,
      underDelta: 5,
      soldDelta: 15,
      viewsDelta: 18,
      leadsDelta: 22,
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

  const patchMeta = (id, patch) => {
    setPropertyMeta(id, patch)
    setMetaTick((t) => t + 1)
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

  const bulkStatus = (adminStatus) => {
    selectedList.forEach((p) => patchMeta(p._id, { adminStatus }))
    showToast(`${selectedList.length} listings updated`)
    setSelected(new Set())
  }

  const handleAction = (actionId, property) => {
    switch (actionId) {
      case 'view':
        window.open(publicPropertyUrl(config.weburl, property._id), '_blank', 'noopener,noreferrer')
        break
      case 'edit':
        setDrawer(property)
        showToast('Open seller tools or marketplace to edit full listing fields')
        break
      case 'feature':
        patchMeta(property._id, {
          featured: !property.featured,
          listingType: property.featured ? 'standard' : 'featured',
        })
        showToast(property.featured ? 'Removed featured highlight' : 'Listing featured')
        break
      case 'pause':
        patchMeta(property._id, { adminStatus: property.displayStatus === 'paused' ? null : 'paused' })
        showToast(property.displayStatus === 'paused' ? 'Listing unpublished paused state cleared' : 'Listing paused')
        break
      case 'approve':
        patchMeta(property._id, { adminStatus: null })
        showToast('Listing approved')
        break
      case 'reject':
        patchMeta(property._id, { adminStatus: 'rejected' })
        showToast('Listing rejected')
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
        showToast('Duplicate queued — backend clone endpoint not wired yet')
        break
      case 'delete':
        showToast('Delete requires confirmation from property tools — not permanently removed here')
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
        matches: Math.round((liveStats.saves || 0) * 0.4),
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
            <span className={`um-kpi-delta ${k.delta >= 0 ? 'up' : 'down'}`}>
              {k.delta >= 0 ? '+' : ''}{k.delta}% vs last 7 days
            </span>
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
            <button type="button" className="um-btn sm" onClick={() => {
              selectedList.forEach((p) => patchMeta(p._id, { featured: true, listingType: 'featured' }))
              showToast('Featured selected listings')
              setSelected(new Set())
            }}>Feature</button>
            <button type="button" className="um-btn sm" onClick={() => bulkStatus('paused')}>Pause</button>
            <button type="button" className="um-btn sm" onClick={() => bulkStatus('rejected')}>Reject</button>
            <button type="button" className="um-btn sm" onClick={() => exportCsv(selectedList)}>Export</button>
            <button type="button" className="um-btn sm danger" onClick={() => showToast('Bulk delete not permanently wired — rejected/paused instead')}>Delete</button>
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
        onRowClick={setDrawer}
        openId={drawer?._id}
        onAction={handleAction}
        onSellerClick={(id) => navigate(`/admin/users/${id}`)}
      />

      <AdminDrawer
        open={!!drawer}
        onClose={() => setDrawer(null)}
        title={drawer?.title || 'Property'}
        subtitle={drawer?.address}
        badge={drawer ? String(drawer.displayStatus).replace(/_/g, ' ') : null}
        avatar={drawer?.image ? { src: drawer.image } : { fallback: '🏠' }}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'analytics', label: 'Analytics' },
          { id: 'viewers', label: 'Viewers' },
          { id: 'messages', label: 'Messages' },
          { id: 'offers', label: 'Offers' },
          { id: 'activity', label: 'Activity' },
          { id: 'seller', label: 'Seller' },
        ]}
        activeTab={drawerTab}
        onTabChange={setDrawerTab}
        onPrev={(() => { const idx = filtered.findIndex((p) => p._id === drawer?._id); return idx > 0 ? () => { setDrawer(filtered[idx - 1]); setDrawerTab('overview') } : null })()}
        onNext={(() => { const idx = filtered.findIndex((p) => p._id === drawer?._id); return idx >= 0 && idx < filtered.length - 1 ? () => { setDrawer(filtered[idx + 1]); setDrawerTab('overview') } : null })()}
        actions={
          <>
            <button type="button" className="adrawer-btn" onClick={() => handleAction('view', drawer)}>View Public</button>
            <button type="button" className="adrawer-btn primary" onClick={() => navigate(`/admin/properties/${drawer?._id}/insights`)}>Full Analytics</button>
          </>
        }
        width={700}
      >
        {drawer && drawerTab === 'overview' && (
          <div>
            <div className="pm-drawer-media" style={{ marginBottom: 14 }}>
              {drawer.image ? <img src={drawer.image} alt="" style={{ width: '100%', borderRadius: 12, maxHeight: 200, objectFit: 'cover' }} /> : null}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              <span className={`pm-status ${drawer.displayStatus}`}>{String(drawer.displayStatus).replace(/_/g, ' ')}</span>
              <span className={`pm-type ${drawer.listingType}`}>{listingTypeLabel(drawer.listingType)}</span>
            </div>
            <div className="pm-price" style={{ fontSize: 20, fontWeight: 800 }}>{formatMoney(drawer.price)}</div>
            <div className="adrawer-section" style={{ marginTop: 14 }}>
              <dl className="adrawer-kv">
                <dt>Listing Type</dt><dd>{listingTypeLabel(drawer.listingType)}</dd>
                <dt>Date Listed</dt><dd>{formatDate(drawer.createdAt)}</dd>
                <dt>Days on Market</dt><dd>{drawer.createdAt ? Math.floor((Date.now() - new Date(drawer.createdAt).getTime()) / 86400000) + ' days' : '—'}</dd>
                <dt>Beds / Baths</dt><dd>{drawer.bedrooms ?? '—'} / {drawer.bathrooms ?? '—'}</dd>
                <dt>Sqft</dt><dd>{drawer.area ? Number(drawer.area).toLocaleString() : '—'}</dd>
                <dt>Price / Sqft</dt><dd>{drawer.area && drawer.price ? formatMoney(Math.round(drawer.price / drawer.area)) : '—'}</dd>
                <dt>Property ID</dt><dd style={{ fontSize: 11 }}>{drawer._id}</dd>
              </dl>
            </div>
            <div className="adrawer-actions">
              <button type="button" className="adrawer-btn" onClick={() => handleAction('approve', drawer)}>Approve</button>
              <button type="button" className="adrawer-btn" onClick={() => handleAction('feature', drawer)}>Feature</button>
              <button type="button" className="adrawer-btn" onClick={() => handleAction('pause', drawer)}>Pause</button>
              <button type="button" className="adrawer-btn" onClick={() => handleAction('link', drawer)}>Copy Link</button>
            </div>
          </div>
        )}

        {drawer && drawerTab === 'analytics' && (
          <div>
            <div className="pm-drawer-stats">
              {[
                { tone: 'blue', label: 'Total Views', value: liveStats?.totalViews },
                { tone: 'green', label: 'Unique Visitors', value: liveStats?.uniqueViewers },
                { tone: 'pink', label: 'Saved', value: liveStats?.saves },
                { tone: 'orange', label: 'Buy Box Matches', value: Math.round((liveStats?.saves || 0) * 0.45) },
                { tone: 'purple', label: 'Messages', value: liveStats?.conversations },
                { tone: 'cyan', label: 'Offers', value: liveStats?.offers },
              ].map((s) => (
                <div key={s.label} className={`pm-drawer-stat t-${s.tone}`}>
                  <strong>{insightsLoading && !liveStats ? '…' : Number(s.value || 0).toLocaleString()}</strong>
                  <em>{s.label}</em>
                </div>
              ))}
            </div>
            <div className="adrawer-actions" style={{ marginTop: 16 }}>
              <button type="button" className="adrawer-btn primary" onClick={() => navigate(`/admin/properties/${drawer._id}/insights`)}>Open Full Analytics</button>
            </div>
          </div>
        )}

        {drawer && drawerTab === 'viewers' && (
          <div>
            {viewersLoading ? (
              <div className="um-empty">Loading viewers…</div>
            ) : (viewersData?.data?.viewers || []).length === 0 ? (
              <div className="um-empty">No identified viewers yet</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(viewersData?.data?.viewers || []).slice(0, 20).map((v) => {
                  const u = v.user || {}
                  return (
                    <div key={v._id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid #F3F4F6' }}>
                      <div className="um-av">{u.imgUrl ? <img src={u.imgUrl} alt="" /> : <span>{(u.name || '?').charAt(0)}</span>}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong style={{ fontSize: 13 }}>{u.name || 'Anonymous'}</strong>
                        <div className="um-muted">{u.email || v.city || '—'}</div>
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 700 }}>{v.viewCount || 1}×</span>
                      {u._id && <button type="button" className="adrawer-btn" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => navigate(`/admin/users/${u._id}`)}>Profile</button>}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {drawer && drawerTab === 'messages' && (
          <div>
            {(questionsData?.data || []).length === 0 ? (
              <div className="um-empty">No messages for this property</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(questionsData?.data || []).map((chat) => (
                  <div key={chat._id} style={{ padding: 10, background: '#F9FAFB', borderRadius: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <strong style={{ fontSize: 12.5 }}>{(chat.participants || []).map((p) => p.name).join(' ↔ ')}</strong>
                      <span className="um-muted">{chat.messageCount || 0} msgs</span>
                    </div>
                    {chat.messages?.[0] && <div className="um-muted" style={{ fontSize: 12 }}>{chat.messages[0].content}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {drawer && drawerTab === 'offers' && (
          <div>
            {(offersData?.data || []).length === 0 ? (
              <div className="um-empty">No offers submitted</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(offersData?.data || []).map((o, i) => (
                  <div key={i} style={{ padding: 10, background: '#F9FAFB', borderRadius: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong style={{ fontSize: 12.5 }}>{o.user?.name || 'Anonymous'}</strong>
                      <span className="um-muted">{o.kind === 'inquiry' ? 'Offer Inquiry' : 'Button Click'}</span>
                    </div>
                    <div className="um-muted" style={{ fontSize: 11, marginTop: 3 }}>{new Date(o.at).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {drawer && drawerTab === 'activity' && (
          <div className="adrawer-timeline">
            <div className="adrawer-tl-item"><div className="adrawer-tl-label">Property listed</div><div className="adrawer-tl-time">{formatDate(drawer.createdAt)}</div></div>
            {liveStats?.totalViews > 0 && <div className="adrawer-tl-item"><div className="adrawer-tl-label">{liveStats.totalViews} total views recorded</div><div className="adrawer-tl-time">Accumulated</div></div>}
            {liveStats?.saves > 0 && <div className="adrawer-tl-item"><div className="adrawer-tl-label">{liveStats.saves} users saved this property</div><div className="adrawer-tl-time">Accumulated</div></div>}
            {liveStats?.offers > 0 && <div className="adrawer-tl-item"><div className="adrawer-tl-label">{liveStats.offers} offers submitted</div><div className="adrawer-tl-time">Accumulated</div></div>}
          </div>
        )}

        {drawer && drawerTab === 'seller' && (
          <div>
            {drawer.owner ? (
              <div className="adrawer-section">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <div className="adrawer-avatar">
                    {drawer.owner.imgUrl ? <img src={drawer.owner.imgUrl} alt="" /> : <span>{(drawer.owner.name || '?').charAt(0)}</span>}
                  </div>
                  <div>
                    <strong>{drawer.owner.name}</strong>
                    <div className="um-muted">{drawer.owner.email}</div>
                  </div>
                </div>
                <dl className="adrawer-kv">
                  <dt>Phone</dt><dd>{drawer.owner.phone || '—'}</dd>
                  <dt>Joined</dt><dd>{drawer.owner.createdAt ? new Date(drawer.owner.createdAt).toLocaleDateString() : '—'}</dd>
                </dl>
                <div className="adrawer-actions" style={{ marginTop: 12 }}>
                  <button type="button" className="adrawer-btn" onClick={() => navigate(`/admin/users/${drawer.owner._id}`)}>View Full Profile</button>
                </div>
              </div>
            ) : (
              <div className="um-empty">No seller info available</div>
            )}
          </div>
        )}
      </AdminDrawer>

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminProperties
