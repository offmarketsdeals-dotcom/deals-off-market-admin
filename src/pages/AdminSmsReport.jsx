import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAdminControlCenter } from '../hooks/useAdminQueries'
import './AdminInsights.css'

const METRICS = [
  { id: 'delivered', label: 'Delivery Rate' },
  { id: 'failed', label: 'Failed' },
  { id: 'optouts', label: 'Opt-Outs' },
  { id: 'credits', label: 'Remaining Credits' },
]

const AdminSmsReport = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const metric = METRICS.some((m) => m.id === searchParams.get('metric'))
    ? searchParams.get('metric')
    : 'delivered'
  const { data } = useAdminControlCenter()
  const sms = data?.data?.sms || {}

  const cards = [
    { id: 'delivered', label: 'Delivery Rate', value: sms.deliveryRate != null ? `${sms.deliveryRate}%` : '—' },
    { id: 'failed', label: 'Failed', value: sms.failed ?? 0 },
    { id: 'optouts', label: 'Opt-Outs', value: sms.optOuts ?? 0 },
    { id: 'credits', label: 'Remaining Credits', value: sms.remainingCredits ?? '—' },
  ]

  return (
    <div className="insights-page">
      <button className="insights-back" onClick={() => navigate('/admin')}>← Back to dashboard</button>
      <div className="admin-page-header" style={{ marginBottom: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.7rem' }}>SMS Performance Logs</h1>
          <p style={{ margin: '0.35rem 0 0', color: '#6C6C6C' }}>
            Delivery, failures, and opt-out detail for marketplace SMS.
          </p>
        </div>
      </div>

      <div className="insights-stat-grid">
        {cards.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`insights-stat${metric === c.id ? ' active' : ''}`}
            onClick={() => setSearchParams({ metric: c.id }, { replace: true })}
          >
            <div className="is-label">{c.label}</div>
            <div className="is-value">{typeof c.value === 'number' ? c.value.toLocaleString() : c.value}</div>
          </button>
        ))}
      </div>

      <div className="insights-tabs">
        {METRICS.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`insights-tab${metric === m.id ? ' active' : ''}`}
            onClick={() => setSearchParams({ metric: m.id }, { replace: true })}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="insights-panel">
        <h2>{METRICS.find((m) => m.id === metric)?.label}</h2>
        <div className="empty-state">
          {sms.hasLogs
            ? 'No SMS rows for this filter.'
            : 'SMS message logging is not connected yet. Metrics and this report will fill automatically once SMS gateway logs are enabled.'}
        </div>
      </div>
    </div>
  )
}

export default AdminSmsReport
