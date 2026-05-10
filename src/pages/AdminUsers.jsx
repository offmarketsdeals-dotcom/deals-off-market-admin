import { useState } from 'react'
import { useAdminUsers } from '../hooks/useAdminQueries'
import AdminUsersTable from '../components/Tables/AdminUsersTable'
import './AdminPages.css'

const AdminUsers = () => {
  const [page, setPage] = useState(1)
  const limit = 10

  const { data, isLoading, error, refetch } = useAdminUsers(page, limit)

  const handlePageChange = (newPage) => {
    setPage(newPage)
  }

  const handleRefresh = () => {
    refetch()
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1>Users Management</h1>
          <p>Manage all registered users in the system</p>
        </div>
        <button 
          className="refresh-button"
          onClick={handleRefresh}
          disabled={isLoading}
        >
          {isLoading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="admin-page-content">
        <AdminUsersTable
          users={data?.data || []}
          meta={data?.meta || { count: 0, pages: 1 }}
          loading={isLoading}
          error={error}
          page={page}
          onPageChange={handlePageChange}
        />
      </div>
    </div>
  )
}

export default AdminUsers
