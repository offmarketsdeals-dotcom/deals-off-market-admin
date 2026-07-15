import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDeleteAdminUser } from '../../hooks/useAdminQueries'
import AdminBuyBoxView from '../AdminBuyBoxView'
import './Tables.css'

const SkeletonRows = () => (
  <>
    {[...Array(6)].map((_, i) => (
      <tr key={i}>
        <td>
          <div className="user-cell">
            <div className="skeleton-cell circle" />
            <div style={{ flex: 1 }}>
              <div className="skeleton-cell" style={{ width: 120, marginBottom: 8 }} />
              <div className="skeleton-cell" style={{ width: 160 }} />
            </div>
          </div>
        </td>
        <td><div className="skeleton-cell" style={{ width: 90 }} /></td>
        <td><div className="skeleton-cell" style={{ width: 100 }} /></td>
        <td><div className="skeleton-cell" style={{ width: 70 }} /></td>
        <td><div className="skeleton-cell" style={{ width: 80 }} /></td>
        <td><div className="skeleton-cell" style={{ width: 140 }} /></td>
      </tr>
    ))}
  </>
)

const EyeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </svg>
)

const AdminUsersTable = ({ users, meta, loading, error, page, onPageChange }) => {
  const navigate = useNavigate()
  const [userToView, setUserToView] = useState(null)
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
  const from = users.length === 0 ? 0 : (page - 1) * 10 + 1
  const to = (page - 1) * 10 + users.length

  return (
    <>
      <div className="table-container users-table-card">
        <div className="table-header">
          <div>
            <h3>All Users</h3>
            <p className="table-subtitle">
              Showing {from}-{to} of {meta.count.toLocaleString()}
            </p>
          </div>
          <span className="table-count-badge">{meta.count.toLocaleString()}</span>
        </div>

        <div className="table-wrapper">
          <table className="admin-table users-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Phone</th>
                <th>Social</th>
                <th>Buy Box</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {showSkeleton ? (
                <SkeletonRows />
              ) : users.length > 0 ? (
                users.map((user) => (
                  <tr key={user._id}>
                    <td>
                      <div className="user-cell">
                        <div className="user-avatar">
                          {user.imgUrl ? (
                            <img src={user.imgUrl} alt={user.name || 'User'} />
                          ) : (
                            <span>{(user.name || user.email || '?').charAt(0).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="user-cell-text">
                          <button
                            type="button"
                            className="user-name-link"
                            onClick={() => navigate(`/admin/users/${user._id}`)}
                          >
                            {user.name || 'Unnamed user'}
                          </button>
                          <span className="user-email">{user.email || '—'}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="muted-cell">{user.phone || '—'}</span>
                    </td>
                    <td>
                      <div className="social-links compact">
                        {user.facebook && (
                          <a
                            href={user.facebook}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="social-pill"
                            title="Facebook"
                          >
                            FB
                          </a>
                        )}
                        {user.instagram && (
                          <a
                            href={user.instagram}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="social-pill"
                            title="Instagram"
                          >
                            IG
                          </a>
                        )}
                        {!user.facebook && !user.instagram && (
                          <span className="no-social">—</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="buybox-cell">
                        <span className={`status-pill-sm ${user.buyBoxCompleted ? 'done' : 'pending'}`}>
                          {user.buyBoxCompleted ? 'Done' : 'Pending'}
                        </span>
                        <AdminBuyBoxView userId={user._id} userName={user.name} />
                      </div>
                    </td>
                    <td>
                      <span className="muted-cell">
                        {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="action-button primary"
                          onClick={() => navigate(`/admin/users/${user._id}`)}
                          title="Open full admin profile"
                        >
                          <EyeIcon />
                          Profile
                        </button>
                        <button
                          type="button"
                          className="action-button ghost icon-only"
                          onClick={() => setUserToView(user)}
                          title="Quick view"
                        >
                          <EyeIcon />
                        </button>
                        <button
                          type="button"
                          className="action-button danger icon-only"
                          onClick={() => {
                            setDeleteError('')
                            setUserToDelete(user)
                          }}
                          disabled={deleteUserMutation.isPending}
                          title="Remove user"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="no-data">
                    No users match your filters.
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

      {userToView && (
        <div className="modal-overlay" onClick={() => setUserToView(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>User Details</h3>
              <button type="button" className="modal-close" onClick={() => setUserToView(null)}>
                ×
              </button>
            </div>
            <div className="modal-body">
              <div className="user-view-layout">
                <div className="user-view-avatar">
                  {userToView.imgUrl ? (
                    <img src={userToView.imgUrl} alt={userToView.name || 'User'} />
                  ) : (
                    <span>{(userToView.name || userToView.email || '?').charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="user-view-fields">
                  <div className="user-view-row">
                    <span className="user-view-label">Name</span>
                    <span className="user-view-value">{userToView.name || '-'}</span>
                  </div>
                  <div className="user-view-row">
                    <span className="user-view-label">Email</span>
                    <span className="user-view-value">{userToView.email || '-'}</span>
                  </div>
                  <div className="user-view-row">
                    <span className="user-view-label">Phone</span>
                    <span className="user-view-value">{userToView.phone || '-'}</span>
                  </div>
                  <div className="user-view-row">
                    <span className="user-view-label">Facebook</span>
                    <span className="user-view-value">
                      {userToView.facebook ? (
                        <a href={userToView.facebook} target="_blank" rel="noopener noreferrer">
                          {userToView.facebook}
                        </a>
                      ) : (
                        '-'
                      )}
                    </span>
                  </div>
                  <div className="user-view-row">
                    <span className="user-view-label">Instagram</span>
                    <span className="user-view-value">
                      {userToView.instagram ? (
                        <a href={userToView.instagram} target="_blank" rel="noopener noreferrer">
                          {userToView.instagram}
                        </a>
                      ) : (
                        '-'
                      )}
                    </span>
                  </div>
                  <div className="user-view-row">
                    <span className="user-view-label">Buy Box</span>
                    <span className="user-view-value">
                      {userToView.buyBoxCompleted ? 'Completed' : 'Not completed'}
                    </span>
                  </div>
                  <div className="user-view-row">
                    <span className="user-view-label">Deal Alerts</span>
                    <span className="user-view-value">
                      {userToView.dealAlertsEnabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <div className="user-view-row">
                    <span className="user-view-label">Created</span>
                    <span className="user-view-value">
                      {userToView.createdAt
                        ? new Date(userToView.createdAt).toLocaleString()
                        : '-'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="modal-footer-actions">
                <button
                  type="button"
                  className="action-button ghost"
                  onClick={() => {
                    setUserToView(null)
                    navigate(`/admin/users/${userToView._id}`)
                  }}
                >
                  Open Profile
                </button>
                <button
                  type="button"
                  className="action-button primary solid"
                  onClick={() => setUserToView(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
              <p className="delete-copy">
                Are you sure you want to remove{' '}
                <strong>{userToDelete.name || userToDelete.email}</strong>?
                This will permanently delete their account and buy box.
              </p>
              {deleteError && (
                <div className="error-message" style={{ margin: '0 0 1rem 0' }}>
                  {deleteError}
                </div>
              )}
              <div className="modal-footer-actions">
                <button
                  className="action-button ghost"
                  onClick={handleCloseDeleteModal}
                  disabled={deleteUserMutation.isPending}
                >
                  Cancel
                </button>
                <button
                  className="action-button danger solid"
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
