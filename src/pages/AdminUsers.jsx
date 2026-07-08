import { useState, useMemo } from 'react'
import { useAdminUsers } from '../hooks/useAdminQueries'
import AdminUsersTable from '../components/Tables/AdminUsersTable'
import './AdminPages.css'

const icons = {
  users: (
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
  ),
  new: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="16" />
      <line x1="8" y1="12" x2="16" y2="12" />
    </>
  ),
  buybox: (
    <>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </>
  ),
  active: (
    <>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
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

const AdminUsers = () => {
  const [page, setPage] = useState(1)
  const limit = 10

  const { data, isLoading, error, refetch } = useAdminUsers(page, limit)
  const { data: allData, isLoading: statsLoading } = useAdminUsers(1, 1000)

  const stats = useMemo(() => {
    const all = allData?.data || []
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const newThisMonth = all.filter((u) => u.createdAt && new Date(u.createdAt) >= startOfMonth).length
    const withBuyBox = all.filter((u) => u.buyBoxCompleted).length
    const activeUsers = all.filter((u) => u.dealAlertsEnabled).length
    return {
      total: allData?.meta?.count ?? all.length,
      newThisMonth,
      withBuyBox,
      activeUsers,
    }
  }, [allData])

  const handleRefresh = () => refetch()

  const cards = [
    { label: 'Total Users', value: stats.total, icon: 'users', accent: 'gold' },
    { label: 'Active Users', value: stats.activeUsers, icon: 'active', accent: 'success' },
    { label: 'New This Month', value: stats.newThisMonth, icon: 'new', accent: 'info' },
    { label: 'Completed Buy Box', value: stats.withBuyBox, icon: 'buybox', accent: 'navy' },
  ]

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1>Users Management</h1>
          <p>Manage all registered users in the system</p>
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
        <AdminUsersTable
          users={data?.data || []}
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

export default AdminUsers
