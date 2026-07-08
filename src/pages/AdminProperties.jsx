import { useState, useMemo } from 'react'
import { useAdminProperties } from '../hooks/useAdminQueries'
import AdminPropertiesTable from '../components/Tables/AdminPropertiesTable'
import './AdminPages.css'

const icons = {
  home: (
    <path d="M3 9.5 12 3l9 6.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5z" />
  ),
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
  refresh: (
    <>
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </>
  ),
}

const StatIcon = ({ name }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {icons[name]}
  </svg>
)

const AdminProperties = () => {
  const [page, setPage] = useState(1)
  const limit = 10

  const { data, isLoading, error, refetch } = useAdminProperties(page, limit)
  const { data: allData, isLoading: statsLoading } = useAdminProperties(1, 1000)

  const stats = useMemo(() => {
    const all = allData?.data || []
    const active = all.filter((p) => p.propertyStatus === 'active').length
    const sold = all.filter((p) => p.propertyStatus === 'sold').length
    const totalViews = all.reduce((sum, p) => sum + (p.totalViews || 0), 0)
    return {
      total: allData?.meta?.count ?? all.length,
      active,
      sold,
      totalViews,
    }
  }, [allData])

  const handleRefresh = () => refetch()

  const cards = [
    { label: 'Total Properties', value: stats.total, icon: 'home', accent: 'gold' },
    { label: 'Active', value: stats.active, icon: 'active', accent: 'success' },
    { label: 'Sold', value: stats.sold, icon: 'sold', accent: 'navy' },
    { label: 'Total Views', value: stats.totalViews, icon: 'views', accent: 'info' },
  ]

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1>Properties Management</h1>
          <p>Manage all properties listed in the system</p>
        </div>
        <button
          className={`refresh-button ${isLoading ? 'spinning' : ''}`}
          onClick={handleRefresh}
          disabled={isLoading}
        >
          <StatIcon name="refresh" />
          {isLoading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="page-stats">
        {cards.map((c) => (
          <div key={c.label} className={`page-stat-card ${c.accent}`}>
            <div className="page-stat-icon">
              <StatIcon name={c.icon} />
            </div>
            <div>
              <div className="page-stat-label">{c.label}</div>
              <div className="page-stat-value">
                {statsLoading ? <span className="mini-skeleton" /> : Number(c.value).toLocaleString()}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="admin-page-content">
        <AdminPropertiesTable
          properties={data?.data || []}
          meta={data?.meta || { count: 0, pages: 1 }}
          loading={isLoading}
          error={error}
          page={page}
          onPageChange={setPage}
        />
      </div>
    </div>
  )
}

export default AdminProperties
