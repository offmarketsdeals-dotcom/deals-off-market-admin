import { useState, useMemo, useEffect } from 'react'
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

const AdminUsers = () => {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [buyBoxFilter, setBuyBoxFilter] = useState('all')
  const limit = 10

  const { isLoading, error, refetch } = useAdminUsers(page, limit)
  const { data: allData, isLoading: statsLoading, refetch: refetchAll } = useAdminUsers(1, 1000)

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
      withoutBuyBox: Math.max(0, (allData?.meta?.count ?? all.length) - withBuyBox),
    }
  }, [allData])

  const filteredUsers = useMemo(() => {
    const all = allData?.data || []
    const q = search.trim().toLowerCase()
    return all.filter((u) => {
      if (buyBoxFilter === 'done' && !u.buyBoxCompleted) return false
      if (buyBoxFilter === 'pending' && u.buyBoxCompleted) return false
      if (!q) return true
      return [u.name, u.email, u.phone].some((v) => String(v || '').toLowerCase().includes(q))
    })
  }, [allData, search, buyBoxFilter])

  const pages = Math.max(1, Math.ceil(filteredUsers.length / limit) || 1)
  const pageUsers = filteredUsers.slice((page - 1) * limit, page * limit)

  useEffect(() => {
    setPage(1)
  }, [search, buyBoxFilter])

  useEffect(() => {
    if (page > pages) setPage(pages)
  }, [page, pages])

  const handleRefresh = () => {
    refetch()
    refetchAll()
  }

  const cards = [
    { label: 'Total Users', value: stats.total, icon: 'users', featured: true },
    { label: 'Active Alerts', value: stats.activeUsers, icon: 'active' },
    { label: 'New This Month', value: stats.newThisMonth, icon: 'new' },
    { label: 'Buy Box Done', value: stats.withBuyBox, icon: 'buybox' },
  ]

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1>Users</h1>
          <p>Manage registered investors, sellers, and their buy boxes.</p>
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
                {stats.withoutBuyBox.toLocaleString()} still need a buy box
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
            placeholder="Search by name, email, or phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="ap-filters">
          {[
            { id: 'all', label: 'All' },
            { id: 'done', label: 'Buy Box Done' },
            { id: 'pending', label: 'No Buy Box' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`ap-chip${buyBoxFilter === f.id ? ' active' : ''}`}
              onClick={() => setBuyBoxFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="admin-page-content">
        <AdminUsersTable
          users={pageUsers}
          meta={{ count: filteredUsers.length, pages }}
          loading={statsLoading}
          error={error}
          page={page}
          onPageChange={setPage}
        />
      </div>
    </div>
  )
}

export default AdminUsers
