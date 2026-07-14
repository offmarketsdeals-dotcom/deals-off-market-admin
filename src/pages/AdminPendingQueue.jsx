import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAdminPendingQueue } from '../hooks/useAdminQueries'
import './AdminInsights.css'

const TYPES = [
  { id: 'approval', label: 'Properties waiting for approval', tone: 'orange' },
  { id: 'photos', label: 'Properties missing photos', tone: 'red' },
  { id: 'buybox', label: 'Users without Buy Box', tone: 'yellow' },
  { id: 'email', label: 'Failed Email Campaigns', tone: 'blue' },
  { id: 'sms', label: 'Failed SMS Campaigns', tone: 'purple' },
  { id: 'support', label: 'Pending Support Messages', tone: 'green' },
]

const formatDate = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

const AdminPendingQueue = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const type = TYPES.some((t) => t.id === searchParams.get('type'))
    ? searchParams.get('type')
    : 'approval'
  const { data, isLoading, error } = useAdminPendingQueue(type === 'sms' ? 'email' : type)
  const items = type === 'sms' ? [] : (data?.data || [])

  const current = TYPES.find((t) => t.id === type)

  return (
    <div className="insights-page">
      <button className="insights-back" onClick={() => navigate('/admin')}>← Back to dashboard</button>
      <div className="admin-page-header" style={{ marginBottom: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.7rem' }}>Pending Approvals</h1>
          <p style={{ margin: '0.35rem 0 0', color: '#6C6C6C' }}>
            Priority queue for marketplace admin actions.
          </p>
        </div>
      </div>

      <div className="insights-tabs">
        {TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`insights-tab${type === t.id ? ' active' : ''}`}
            onClick={() => setSearchParams({ type: t.id }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="insights-panel">
        <h2>{current?.label}</h2>
        {isLoading && <div className="loading-state">Loading queue…</div>}
        {error && <div className="error-state">{error.message || 'Failed to load queue'}</div>}
        {!isLoading && items.length === 0 && (
          <div className="empty-state">
            {type === 'sms' ? 'No failed SMS campaigns logged yet' : 'Nothing pending in this queue'}
          </div>
        )}
        {items.length > 0 && type === 'buybox' && (
          <table className="insights-table">
            <thead>
              <tr><th>User</th><th>Email</th><th>Joined</th></tr>
            </thead>
            <tbody>
              {items.map((u) => (
                <tr key={u._id} className="clickable-row" onClick={() => navigate(`/admin/users/${u._id}`)}>
                  <td className="person-name">{u.name}</td>
                  <td>{u.email}</td>
                  <td>{formatDate(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {items.length > 0 && (type === 'approval' || type === 'photos') && (
          <table className="insights-table">
            <thead>
              <tr><th>Property</th><th>Owner</th><th>Photos</th><th>Updated</th></tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p._id} className="clickable-row" onClick={() => navigate(`/admin/properties/${p._id}/insights`)}>
                  <td className="person-name">{p.title || 'Untitled'}</td>
                  <td>{p.user?.name || p.user?.email || '—'}</td>
                  <td>{p.images?.length || 0}</td>
                  <td>{formatDate(p.updatedAt || p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {items.length > 0 && type === 'email' && (
          <table className="insights-table">
            <thead>
              <tr><th>Recipient</th><th>Subject</th><th>Bounced</th></tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e._id} className="clickable-row" onClick={() => navigate('/admin/email?metric=bounced')}>
                  <td>{e.recipientEmail}</td>
                  <td>{e.subject || e.property?.title || e.type}</td>
                  <td>{formatDate(e.bouncedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {items.length > 0 && type === 'support' && (
          <table className="insights-table">
            <thead>
              <tr><th>From</th><th>Message</th><th>When</th></tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <tr key={m._id} className="clickable-row" onClick={() => navigate('/admin/chats')}>
                  <td>{m.user?.name || m.user?.email || 'User'}</td>
                  <td style={{ maxWidth: 420 }}>{m.content}</td>
                  <td>{formatDate(m.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

export default AdminPendingQueue
