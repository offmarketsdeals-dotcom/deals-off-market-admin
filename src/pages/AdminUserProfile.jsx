import { useNavigate, useParams } from 'react-router-dom'
import { useAdminUserDetails } from '../hooks/useAdminQueries'
import './AdminInsights.css'

const formatDate = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

const AdminUserProfile = () => {
  const { userId } = useParams()
  const navigate = useNavigate()
  const { data, isLoading, error } = useAdminUserDetails(userId)

  const payload = data?.data
  const user = payload?.user
  const properties = payload?.properties || []
  const stats = payload?.stats || {}
  const buybox = payload?.buybox

  if (isLoading) return <div className="loading-state">Loading profile…</div>
  if (error || !user) {
    return (
      <div className="error-state">
        {error?.message || 'User not found'}
        <div style={{ marginTop: '1rem' }}>
          <button className="insights-back" onClick={() => navigate('/admin/users')}>← Back to users</button>
        </div>
      </div>
    )
  }

  const initial = (user.name || user.email || '?').charAt(0).toUpperCase()

  return (
    <div className="insights-page">
      <button className="insights-back" onClick={() => navigate(-1)}>← Back</button>

      <div className="insights-stat-grid">
        <div className="insights-stat" style={{ cursor: 'default' }}>
          <div className="is-label">Properties</div>
          <div className="is-value">{stats.propertiesCount ?? 0}</div>
        </div>
        <button
          className="insights-stat"
          type="button"
          onClick={() => navigate('/admin/views')}
        >
          <div className="is-label">Total Views</div>
          <div className="is-value">{(stats.totalViews || 0).toLocaleString()}</div>
        </button>
        <div className="insights-stat" style={{ cursor: 'default' }}>
          <div className="is-label">Watchlist Items</div>
          <div className="is-value">{stats.watchlistCount ?? 0}</div>
        </div>
        <button
          className="insights-stat"
          type="button"
          onClick={() => navigate('/admin/chats')}
        >
          <div className="is-label">Conversations</div>
          <div className="is-value">{stats.chatsCount ?? 0}</div>
        </button>
      </div>

      <div className="profile-grid">
        <div className="profile-card">
          {user.imgUrl ? (
            <img className="profile-avatar-lg" src={user.imgUrl} alt={user.name} />
          ) : (
            <div className="profile-avatar-lg">{initial}</div>
          )}
          <h2>{user.name || 'Unnamed user'}</h2>
          <div className="email">{user.email}</div>
          <div className="profile-kv">
            <div><span>Phone</span><b>{user.phone || '—'}</b></div>
            <div><span>Admin</span><b>{user.isAdmin ? 'Yes' : 'No'}</b></div>
            <div><span>Buy Box</span><b>{stats.buyBoxCompleted ? 'Completed' : 'Incomplete'}</b></div>
            <div><span>Deal Alerts</span><b>{user.dealAlertsEnabled ? 'On' : 'Off'}</b></div>
            <div><span>Joined</span><b>{formatDate(user.createdAt)}</b></div>
          </div>
        </div>

        <div>
          <div className="insights-panel" style={{ marginBottom: '1.25rem' }}>
            <h2>Listed Properties</h2>
            {properties.length === 0 ? (
              <div className="empty-state">No properties listed</div>
            ) : (
              <table className="insights-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Status</th>
                    <th>Views</th>
                    <th>Listed</th>
                  </tr>
                </thead>
                <tbody>
                  {properties.map((p) => (
                    <tr
                      key={p._id}
                      className="clickable-row"
                      onClick={() => navigate(`/admin/properties/${p._id}/insights`)}
                    >
                      <td>
                        <div className="person-name">{p.title || 'Untitled'}</div>
                        <div className="person-sub">
                          {[p.location?.address?.city, p.location?.address?.state].filter(Boolean).join(', ')}
                        </div>
                      </td>
                      <td><span className="badge">{p.propertyStatus || '—'}</span></td>
                      <td>{(p.totalViews || 0).toLocaleString()}</td>
                      <td>{formatDate(p.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="insights-panel">
            <h2>Buy Box</h2>
            {!buybox ? (
              <div className="empty-state">No buy box on file</div>
            ) : (
              <div className="profile-kv">
                {Object.entries(buybox)
                  .filter(([k]) => !['_id', 'user', '__v', 'createdAt', 'updatedAt'].includes(k))
                  .map(([key, val]) => (
                    <div key={key}>
                      <span>{key}</span>
                      <b>{typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val ?? '—')}</b>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default AdminUserProfile
