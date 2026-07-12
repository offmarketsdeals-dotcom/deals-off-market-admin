import { useState } from 'react'
import { useDeleteAdminUser } from '../../hooks/useAdminQueries'
import AdminBuyBoxView from '../AdminBuyBoxView'
import './Tables.css'

const SkeletonRows = () => (
  <>
    {[...Array(6)].map((_, i) => (
      <tr key={i}>
        <td><div className="skeleton-cell" style={{ width: 20 }} /></td>
        <td><div className="skeleton-cell circle" /></td>
        <td><div className="skeleton-cell" style={{ width: 120 }} /></td>
        <td><div className="skeleton-cell" style={{ width: 180 }} /></td>
        <td><div className="skeleton-cell" style={{ width: 90 }} /></td>
        <td><div className="skeleton-cell" style={{ width: 70 }} /></td>
        <td><div className="skeleton-cell" style={{ width: 80 }} /></td>
        <td><div className="skeleton-cell" style={{ width: 70 }} /></td>
      </tr>
    ))}
  </>
)

const AdminUsersTable = ({ users, meta, loading, error, page, onPageChange }) => {
  const [userToDelete, setUserToDelete] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const deleteUserMutation = useDeleteAdminUser()

  const handleConfirmDelete = async () => {
    if (!userToDelete?._id) return
    setDeleteError('')
    try {
      await deleteUserMutation.mutateAsync(userToDelete._id)
      setUserToDelete(null)
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete user')
    }
  }

  const handleCloseDeleteModal = () => {
    if (deleteUserMutation.isPending) return
    setUserToDelete(null)
    setDeleteError('')
  }

  if (error) {
    return (
      <div className="error-message">
        Error: {error.message || 'Failed to load users'}
      </div>
    )
  }

  const showSkeleton = loading && users.length === 0

  return (
    <>
      <div className="table-container">
        <div className="table-header">
          <h3>Users</h3>
          <span className="table-count-badge">{meta.count}</span>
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
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {showSkeleton ? (
                <SkeletonRows />
              ) : users.length > 0 ? (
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
                    <td>
                      <button
                        className="action-button primary"
                        onClick={() => {
                          setDeleteError('')
                          setUserToDelete(user)
                        }}
                        disabled={deleteUserMutation.isPending}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          <line x1="10" y1="11" x2="10" y2="17" />
                          <line x1="14" y1="11" x2="14" y2="17" />
                        </svg>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="no-data">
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

      {userToDelete && (
        <div className="modal-overlay" onClick={handleCloseDeleteModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Remove User</h3>
              <button className="modal-close" onClick={handleCloseDeleteModal} disabled={deleteUserMutation.isPending}>
                ×
              </button>
            </div>
            <div className="modal-body">
              <p style={{ margin: '0 0 1rem 0', color: '#374151', lineHeight: 1.5 }}>
                Are you sure you want to remove{' '}
                <strong>{userToDelete.name || userToDelete.email}</strong>?
                This will permanently delete their account and buy box.
              </p>
              {deleteError && (
                <div className="error-message" style={{ margin: '0 0 1rem 0' }}>
                  {deleteError}
                </div>
              )}
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button
                  className="action-button ghost"
                  onClick={handleCloseDeleteModal}
                  disabled={deleteUserMutation.isPending}
                >
                  Cancel
                </button>
                <button
                  className="action-button primary solid"
                  onClick={handleConfirmDelete}
                  disabled={deleteUserMutation.isPending}
                >
                  {deleteUserMutation.isPending ? 'Removing...' : 'Yes, Remove'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default AdminUsersTable
