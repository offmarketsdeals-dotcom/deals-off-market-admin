import { useState, useMemo, useEffect } from 'react'
import { useAdminProperties } from '../hooks/useAdminQueries'
import AdminPropertiesTable from '../components/Tables/AdminPropertiesTable'
import './AdminPages.css'

const icons = {
  home: <path d="M3 9.5 12 3l9 6.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5z" />,
  active: <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3" />,
  sold: (
    <>
      <line x1="12" y1="1" x2="12" y2="23" />
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </>
  ),
  views: (
    <>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  contract: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </>
  ),
  refresh: (
    <>
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </>
  ),
}

const Icon = ({ name, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {icons[name]}
  </svg>
)

const AdminProperties = () => {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const limit = 10

  const { isLoading, error, refetch } = useAdminProperties(page, limit)
  const { data: allData, isLoading: statsLoading, refetch: refetchAll } = useAdminProperties(1, 1000)

  const stats = useMemo(() => {
    const all = allData?.data || []
    const active = all.filter((p) => p.propertyStatus === 'active').length
    const sold = all.filter((p) => p.propertyStatus === 'sold').length
    const underContract = all.filter((p) => p.propertyStatus === 'under_contract').length
    const totalViews = all.reduce((sum, p) => sum + (p.totalViews || 0), 0)
    return {
      total: allData?.meta?.count ?? all.length,
      active,
      sold,
      underContract,
      totalViews,
    }
  }, [allData])

  const filtered = useMemo(() => {
    const all = allData?.data || []
    const q = search.trim().toLowerCase()
    return all.filter((p) => {
      if (statusFilter !== 'all' && (p.propertyStatus || '') !== statusFilter) return false
      if (!q) return true
      const city = p.location?.address?.city || ''
      const state = p.location?.address?.state || ''
      return [p.title, city, state, p.email, String(p.price || '')].some((v) =>
        String(v || '').toLowerCase().includes(q)
      )
    })
  }, [allData, search, statusFilter])

  const pages = Math.max(1, Math.ceil(filtered.length / limit) || 1)
  const pageItems = filtered.slice((page - 1) * limit, page * limit)

  useEffect(() => {
    setPage(1)
  }, [search, statusFilter])

  useEffect(() => {
    if (page > pages) setPage(pages)
  }, [page, pages])

  const handleRefresh = () => {
    refetch()
    refetchAll()
  }

  const cards = [
    { label: 'Total Properties', value: stats.total, icon: 'home', featured: true },
    { label: 'Active', value: stats.active, icon: 'active' },
    { label: 'Sold', value: stats.sold, icon: 'sold' },
    { label: 'Under Contract', value: stats.underContract, icon: 'contract' },
  ]

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1>Properties</h1>
          <p>Review listings, track performance, and open marketplace insights.</p>
        </div>
        <div className="admin-page-header-actions">
          <button
            type="button"
            className={`ap-btn ap-btn-secondary ${isLoading || statsLoading ? 'spinning' : ''}`}
            onClick={handleRefresh}
            disabled={isLoading || statsLoading}
          >
            <Icon name="refresh" size={16} />
            {isLoading || statsLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="page-stats">
        {cards.map((c) => (
          <div key={c.label} className={`page-stat-card${c.featured ? ' featured' : ''}`}>
            <div className="page-stat-top">
              <span className="page-stat-label">{c.label}</span>
              <span className="page-stat-icon"><Icon name={c.icon} size={16} /></span>
            </div>
            <div className="page-stat-value">
              {statsLoading ? <span className="mini-skeleton" /> : Number(c.value).toLocaleString()}
            </div>
            {c.featured && (
              <div className="page-stat-foot">
                {statsLoading ? '…' : `${stats.totalViews.toLocaleString()} total views`}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="admin-page-toolbar">
        <div className="ap-search">
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder="Search by title, city, email, or price…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="ap-filters">
          {[
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'under_contract', label: 'Under Contract' },
            { id: 'sold', label: 'Sold' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`ap-chip${statusFilter === f.id ? ' active' : ''}`}
              onClick={() => setStatusFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="admin-page-content">
        <AdminPropertiesTable
          properties={pageItems}
          meta={{ count: filtered.length, pages }}
          loading={statsLoading}
          error={error}
          page={page}
          onPageChange={setPage}
        />
      </div>
    </div>
  )
}

export default AdminProperties
