import { useState } from 'react'
import { useAdminUsers } from '../hooks/useAdminQueries'
import AdminChatsTable from '../components/Tables/AdminChatsTable'
import './AdminPages.css'

const AdminChats = () => {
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
          <h1>User Chats Management</h1>
          <p>Monitor and manage user conversations</p>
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
        <AdminChatsTable
          users={data?.data || []}
          loading={isLoading}
          error={error}
          page={page}
          onPageChange={handlePageChange}
          totalPages={data?.meta?.pages || 1}
        />
      </div>
    </div>
  )
}

export default AdminChats
