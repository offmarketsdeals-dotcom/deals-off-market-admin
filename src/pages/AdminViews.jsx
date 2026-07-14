import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAdminViewsOverview } from '../hooks/useAdminQueries'
import './AdminInsights.css'

const formatDate = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const AdminViews = () => {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const limit = 25
  const { data, isLoading, error } = useAdminViewsOverview(page, limit)

  const properties = data?.data || []
  const meta = data?.meta || {}
  const totalPages = meta.pages || 1

  return (
    <div className="insights-page">
      <button className="insights-back" onClick={() => navigate('/admin')}>← Back to dashboard</button>

      <div className="admin-page-header" style={{ marginBottom: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.7rem' }}>Property Views</h1>
          <p style={{ margin: '0.35rem 0 0', color: '#6C6C6C' }}>
            Properties ranked by total views. Open a row to see who viewed each listing and when.
          </p>
        </div>
      </div>

      <div className="insights-stat-grid">
        <div className="insights-stat" style={{ cursor: 'default' }}>
          <div className="is-label">Properties with Views</div>
          <div className="is-value">{(meta.count || 0).toLocaleString()}</div>
        </div>
        <div className="insights-stat" style={{ cursor: 'default' }}>
          <div className="is-label">Total Views</div>
          <div className="is-value">{(meta.totalViews || 0).toLocaleString()}</div>
        </div>
      </div>

      <div className="insights-panel">
        {isLoading && <div className="loading-state">Loading views…</div>}
        {error && <div className="error-state">{error.message || 'Failed to load views'}</div>}
        {!isLoading && !error && properties.length === 0 && (
          <div className="empty-state">No property views recorded yet</div>
        )}
        {!isLoading && properties.length > 0 && (
          <>
            <table className="insights-table">
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Owner</th>
                  <th>Views</th>
                  <th>Status</th>
                  <th>Listed</th>
                </tr>
              </thead>
              <tbody>
                {properties.map((p) => (
                  <tr
                    key={p._id}
                    className="clickable-row"
                    onClick={() => navigate(`/admin/properties/${p._id}/insights?tab=views`)}
                  >
                    <td>
                      <div className="person-name">{p.title || 'Untitled'}</div>
                      <div className="person-sub">
                        {[p.location?.address?.city, p.location?.address?.state].filter(Boolean).join(', ') || '—'}
                      </div>
                    </td>
                    <td>
                      {p.owner ? (
                        <div
                          className="person-cell"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/admin/users/${p.owner._id}`)
                          }}
                        >
                          <div className="person-avatar">
                            {(p.owner.name || p.owner.email || '?').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="person-name">{p.owner.name || '—'}</div>
                            <div className="person-sub">{p.owner.email}</div>
                          </div>
                        </div>
                      ) : '—'}
                    </td>
                    <td><b>{(p.totalViews || 0).toLocaleString()}</b></td>
                    <td><span className="badge">{p.propertyStatus || '—'}</span></td>
                    <td>{formatDate(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button
                  className="insights-tab"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <span style={{ alignSelf: 'center', fontSize: '0.85rem', color: '#6C6C6C' }}>
                  Page {page} of {totalPages}
                </span>
                <button
                  className="insights-tab"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default AdminViews
