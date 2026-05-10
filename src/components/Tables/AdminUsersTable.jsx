import './Tables.css'
import AdminBuyBoxView from '../AdminBuyBoxView'

const AdminUsersTable = ({ users, meta, loading, error, page, onPageChange }) => {
  if (loading && users.length === 0) {
    return (
      <div className="table-loading">
        <div className="loading-spinner">Loading users...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="error-message">
        Error: {error.message || 'Failed to load users'}
      </div>
    )
  }

  return (
    <div className="table-container">
      <div className="table-header">
        <h3>Users ({meta.count})</h3>
      </div>
      
      <div className="table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Avatar</th>
              <th>Name</th>
              <th>Email</th>
              <th>Social Links</th>
              <th>Buy Box</th>
              <th>Created At</th>
            </tr>
          </thead>
          <tbody>
            {users.length > 0 ? (
              users.map((user, idx) => (
                <tr key={user._id}>
                  <td>{(page - 1) * 10 + idx + 1}</td>
                  <td>
                    <div className="user-avatar">
                      {user.imgUrl ? (
                        <img src={user.imgUrl} alt={user.name} />
                      ) : (
                        <span>{user.name?.charAt(0) || '👤'}</span>
                      )}
                    </div>
                  </td>
                  <td>{user.name || '-'}</td>
                  <td>{user.email}</td>
                  <td>
                    <div className="social-links">
                      {user.facebook && (
                        <a 
                          href={user.facebook} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="social-link facebook"
                          title={`Facebook Profile: ${user.facebook}`}
                        >
                          📘 Facebook
                        </a>
                      )}
                      {user.instagram && (
                        <a 
                          href={user.instagram} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="social-link instagram"
                          title={`Instagram Profile: ${user.instagram}`}
                        >
                          📷 Instagram
                        </a>
                      )}
                      {!user.facebook && !user.instagram && (
                        <span className="no-social">Not provided</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <AdminBuyBoxView userId={user._id} userName={user.name} />
                  </td>
                  <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="no-data">
                  No users found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {meta.pages > 1 && (
        <div className="table-pagination">
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={page === 1}
            className="pagination-button"
          >
            Previous
          </button>
          
          <div className="pagination-info">
            Page {page} of {meta.pages}
          </div>
          
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page === meta.pages}
            className="pagination-button"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}

export default AdminUsersTable
