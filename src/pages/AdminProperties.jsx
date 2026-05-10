import { useState } from 'react'
import { useAdminProperties } from '../hooks/useAdminQueries'
import AdminPropertiesTable from '../components/Tables/AdminPropertiesTable'
import './AdminPages.css'

const AdminProperties = () => {
  const [page, setPage] = useState(1)
  const limit = 10

  const { data, isLoading, error, refetch } = useAdminProperties(page, limit)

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
          <h1>Properties Management</h1>
          <p>Manage all properties listed in the system</p>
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
        <AdminPropertiesTable
          properties={data?.data || []}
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

export default AdminProperties
