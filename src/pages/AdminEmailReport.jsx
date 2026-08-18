import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAdminEmailLogs } from '../hooks/useAdminQueries'
import AdminDrawer from '../components/Drawer/AdminDrawer'
import './AdminInsights.css'

const METRICS = [
  { id: 'sent', label: 'Total Sent' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'opened', label: 'Open Rate' },
  { id: 'clicked', label: 'Click Rate' },
  { id: 'bounced', label: 'Bounce Rate' },
  { id: 'spam', label: 'Spam Complaints' },
  { id: 'unsubscribed', label: 'Unsubscribes' },
]

const formatDate = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

const EMAIL_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'performance', label: 'Performance' },
  { id: 'activity', label: 'Activity' },
]

const AdminEmailReport = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const metric = METRICS.some((m) => m.id === searchParams.get('metric'))
    ? searchParams.get('metric')
    : 'sent'
  const [page, setPage] = useState(1)
  const [drawer, setDrawer] = useState(null)
  const [drawerTab, setDrawerTab] = useState('overview')
  const { data, isLoading, error } = useAdminEmailLogs(metric, page, 40)

  const logs = data?.data || []
  const meta = data?.meta || {}
  const stats = meta.stats || {}

  const setMetric = (id) => {
    setPage(1)
    setSearchParams({ metric: id }, { replace: true })
  }

  const cards = [
    { id: 'sent', label: 'Total Sent', value: stats.sent },
    { id: 'delivered', label: 'Delivered', value: stats.delivered },
    { id: 'opened', label: 'Opened', value: stats.opened },
    { id: 'clicked', label: 'Clicked', value: stats.clicked },
    { id: 'bounced', label: 'Bounced', value: stats.bounced },
    { id: 'spam', label: 'Spam', value: stats.spam || 0 },
    { id: 'unsubscribed', label: 'Unsubscribed', value: stats.unsubscribed },
  ]

  const drawerIdx = drawer ? logs.findIndex((l) => l._id === drawer._id) : -1
  const onPrev = drawerIdx > 0 ? () => { setDrawer(logs[drawerIdx - 1]); setDrawerTab('overview') } : null
  const onNext = drawerIdx >= 0 && drawerIdx < logs.length - 1 ? () => { setDrawer(logs[drawerIdx + 1]); setDrawerTab('overview') } : null

  return (
    <div className="insights-page">
      <button className="insights-back" onClick={() => navigate('/admin')}>← Back to dashboard</button>
      <div className="admin-page-header" style={{ marginBottom: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.7rem' }}>Email Campaign Report</h1>
          <p style={{ margin: '0.35rem 0 0', color: '#6C6C6C' }}>
            Detailed delivery logs for marketplace email performance.
          </p>
        </div>
      </div>

      <div className="insights-stat-grid">
        {cards.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`insights-stat${metric === c.id ? ' active' : ''}`}
            onClick={() => setMetric(c.id)}
          >
            <div className="is-label">{c.label}</div>
            <div className="is-value">{Number(c.value || 0).toLocaleString()}</div>
          </button>
        ))}
      </div>

      <div className="insights-tabs">
        {METRICS.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`insights-tab${metric === m.id ? ' active' : ''}`}
            onClick={() => setMetric(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="insights-panel">
        <h2>{METRICS.find((m) => m.id === metric)?.label || 'Logs'}</h2>
        {isLoading && <div className="loading-state">Loading email logs…</div>}
        {error && <div className="error-state">{error.message || 'Failed to load logs'}</div>}
        {!isLoading && !error && logs.length === 0 && (
          <div className="empty-state">No email logs for this metric yet</div>
        )}
        {logs.length > 0 && (
          <>
            <table className="insights-table">
              <thead>
                <tr>
                  <th>Recipient</th>
                  <th>Type</th>
                  <th>Subject / Property</th>
                  <th>Sent</th>
                  <th>Engagement</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log._id} onClick={() => { setDrawer(log); setDrawerTab('overview') }} style={{ cursor: 'pointer' }}>
                    <td>
                      <div className="person-name">{log.user?.name || log.recipientEmail}</div>
                      <div className="person-sub">{log.recipientEmail}</div>
                    </td>
                    <td><span className="badge">{log.type}</span></td>
                    <td>
                      <div className="person-name">{log.subject || '—'}</div>
                      <div className="person-sub">{log.property?.title || ''}</div>
                    </td>
                    <td>{formatDate(log.sentAt)}</td>
                    <td className="event-times">
                      {log.deliveredAt && <span>Delivered {formatDate(log.deliveredAt)}</span>}
                      {log.openedAt && <span>Opened {formatDate(log.openedAt)}</span>}
                      {log.clickedAt && <span>Clicked {formatDate(log.clickedAt)}</span>}
                      {log.bouncedAt && <span>Bounced {formatDate(log.bouncedAt)}</span>}
                      {log.unsubscribedAt && <span>Unsubscribed {formatDate(log.unsubscribedAt)}</span>}
                      {!log.deliveredAt && !log.openedAt && !log.clickedAt && !log.bouncedAt && !log.unsubscribedAt && (
                        <span className="muted">Sent</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(meta.pages || 1) > 1 && (
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button className="insights-tab" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                <span style={{ alignSelf: 'center', fontSize: '0.85rem', color: '#6C6C6C' }}>Page {page} of {meta.pages}</span>
                <button className="insights-tab" disabled={page >= meta.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            )}
          </>
        )}
      </div>

      <AdminDrawer
        open={!!drawer}
        onClose={() => setDrawer(null)}
        title={drawer?.subject || 'Email'}
        subtitle={drawer?.recipientEmail}
        badge={drawer?.bouncedAt ? 'Bounced' : drawer?.openedAt ? 'Opened' : 'Sent'}
        avatar={{ fallback: '✉' }}
        tabs={EMAIL_TABS}
        activeTab={drawerTab}
        onTabChange={setDrawerTab}
        onPrev={onPrev}
        onNext={onNext}
        width={600}
      >
        {drawer && drawerTab === 'overview' && (
          <div className="adrawer-section">
            <dl className="adrawer-kv">
              <dt>Recipient</dt><dd>{drawer.user?.name || drawer.recipientEmail}</dd>
              <dt>Email</dt><dd>{drawer.recipientEmail}</dd>
              <dt>Type</dt><dd>{drawer.type}</dd>
              <dt>Subject</dt><dd>{drawer.subject || '—'}</dd>
              <dt>Property</dt><dd>{drawer.property?.title || '—'}</dd>
              <dt>Sent At</dt><dd>{formatDate(drawer.sentAt)}</dd>
            </dl>
          </div>
        )}

        {drawer && drawerTab === 'performance' && (
          <div className="adrawer-section">
            <dl className="adrawer-kv">
              <dt>Delivered</dt><dd>{drawer.deliveredAt ? formatDate(drawer.deliveredAt) : 'No'}</dd>
              <dt>Opened</dt><dd>{drawer.openedAt ? formatDate(drawer.openedAt) : 'No'}</dd>
              <dt>Clicked</dt><dd>{drawer.clickedAt ? formatDate(drawer.clickedAt) : 'No'}</dd>
              <dt>Bounced</dt><dd>{drawer.bouncedAt ? formatDate(drawer.bouncedAt) : 'No'}</dd>
              <dt>Unsubscribed</dt><dd>{drawer.unsubscribedAt ? formatDate(drawer.unsubscribedAt) : 'No'}</dd>
            </dl>
          </div>
        )}

        {drawer && drawerTab === 'activity' && (
          <div className="adrawer-timeline">
            <div className="adrawer-tl-item"><div className="adrawer-tl-label">Email sent</div><div className="adrawer-tl-time">{formatDate(drawer.sentAt)}</div></div>
            {drawer.deliveredAt && <div className="adrawer-tl-item"><div className="adrawer-tl-label">Delivered</div><div className="adrawer-tl-time">{formatDate(drawer.deliveredAt)}</div></div>}
            {drawer.openedAt && <div className="adrawer-tl-item"><div className="adrawer-tl-label">Opened by recipient</div><div className="adrawer-tl-time">{formatDate(drawer.openedAt)}</div></div>}
            {drawer.clickedAt && <div className="adrawer-tl-item"><div className="adrawer-tl-label">Link clicked</div><div className="adrawer-tl-time">{formatDate(drawer.clickedAt)}</div></div>}
            {drawer.bouncedAt && <div className="adrawer-tl-item"><div className="adrawer-tl-label">Bounced</div><div className="adrawer-tl-time">{formatDate(drawer.bouncedAt)}</div></div>}
          </div>
        )}
      </AdminDrawer>
    </div>
  )
}

export default AdminEmailReport
