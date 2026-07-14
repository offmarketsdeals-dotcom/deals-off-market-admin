import { useMemo } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  useAdminPropertyInsights,
  useAdminPropertyViewers,
  useAdminPropertySaves,
  useAdminPropertyQuestions,
  useAdminPropertyOffers,
} from '../hooks/useAdminQueries'
import './AdminInsights.css'

const TABS = [
  { id: 'views', label: 'Views' },
  { id: 'saves', label: 'Watchlists' },
  { id: 'questions', label: 'Questions' },
  { id: 'offers', label: 'Offers' },
]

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

const Person = ({ user, anonLabel, onClick }) => {
  if (!user) {
    return (
      <div className="person-cell">
        <div className="person-avatar">?</div>
        <div>
          <div className="person-name">Anonymous visitor</div>
          <div className="person-sub">{anonLabel || '—'}</div>
        </div>
      </div>
    )
  }
  return (
    <div className="person-cell" onClick={onClick} style={onClick ? { cursor: 'pointer' } : undefined}>
      <div className="person-avatar">{(user.name || user.email || '?').charAt(0).toUpperCase()}</div>
      <div>
        <div className="person-name">{user.name || 'Unnamed'}</div>
        <div className="person-sub">{user.email}</div>
      </div>
    </div>
  )
}

const ViewsTab = ({ propertyId }) => {
  const navigate = useNavigate()
  const { data, isLoading, error } = useAdminPropertyViewers(propertyId, true)
  const viewers = data?.data?.viewers || []
  const timeline = data?.data?.timeline || []

  if (isLoading) return <div className="loading-state">Loading viewers…</div>
  if (error) return <div className="error-state">{error.message || 'Failed to load viewers'}</div>

  return (
    <>
      <h2>Who viewed this property</h2>
      {viewers.length === 0 ? (
        <div className="empty-state">
          No identified viewers yet. Hourly view totals may still exist below if the views counter logged activity without buyer identity.
        </div>
      ) : (
        <table className="insights-table">
          <thead>
            <tr>
              <th>Viewer</th>
              <th>Views</th>
              <th>First / Last viewed</th>
              <th>Location</th>
              <th>Recent times</th>
            </tr>
          </thead>
          <tbody>
            {viewers.map((v) => (
              <tr key={v._id}>
                <td>
                  <Person
                    user={v.user}
                    anonLabel={v.visitorId ? `Visitor ${v.visitorId.slice(0, 8)}…` : undefined}
                    onClick={v.user?._id ? () => navigate(`/admin/users/${v.user._id}`) : undefined}
                  />
                </td>
                <td><b>{v.viewCount}</b></td>
                <td>
                  <div className="event-times">
                    <span>{formatDate(v.firstViewedAt)}</span>
                    <span className="muted">→ {formatDate(v.lastViewedAt)}</span>
                  </div>
                </td>
                <td>{[v.city, v.region].filter(Boolean).join(', ') || '—'}</td>
                <td>
                  <div className="event-times">
                    {(v.events || []).slice(0, 5).map((e, i) => (
                      <span key={i}>{formatDate(e.at)}{e.source ? ` · ${e.source}` : ''}</span>
                    ))}
                    {(v.events || []).length > 5 && (
                      <span className="muted">+{(v.events || []).length - 5} more</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {timeline.length > 0 && (
        <>
          <h2 style={{ marginTop: '1.5rem' }}>Hourly view log</h2>
          <table className="insights-table">
            <thead>
              <tr>
                <th>Hour</th>
                <th>Views</th>
              </tr>
            </thead>
            <tbody>
              {timeline.slice(0, 48).map((row) => (
                <tr key={row._id}>
                  <td>{formatDate(row.time)}</td>
                  <td>{row.views}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  )
}

const SavesTab = ({ propertyId }) => {
  const navigate = useNavigate()
  const { data, isLoading, error } = useAdminPropertySaves(propertyId, true)
  const saves = data?.data || []

  if (isLoading) return <div className="loading-state">Loading watchlists…</div>
  if (error) return <div className="error-state">{error.message || 'Failed to load saves'}</div>
  if (saves.length === 0) return <div className="empty-state">Nobody has saved this property yet</div>

  return (
    <>
      <h2>Who saved this property</h2>
      <table className="insights-table">
        <thead>
          <tr>
            <th>User</th>
            <th>Saved at</th>
          </tr>
        </thead>
        <tbody>
          {saves.map((s) => (
            <tr
              key={s._id}
              className="clickable-row"
              onClick={() => s.user?._id && navigate(`/admin/users/${s.user._id}`)}
            >
              <td><Person user={s.user} /></td>
              <td>{formatDate(s.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

const QuestionsTab = ({ propertyId }) => {
  const navigate = useNavigate()
  const { data, isLoading, error } = useAdminPropertyQuestions(propertyId, true)
  const chats = data?.data || []

  if (isLoading) return <div className="loading-state">Loading conversations…</div>
  if (error) return <div className="error-state">{error.message || 'Failed to load questions'}</div>
  if (chats.length === 0) return <div className="empty-state">No questions or conversations for this property</div>

  return (
    <>
      <h2>Conversations</h2>
      {chats.map((chat) => (
        <div className="chat-block" key={chat._id}>
          <div className="chat-block-head">
            <div>
              <div className="person-name">{chat.messageCount} messages</div>
              <div className="person-sub">
                {(chat.participants || []).map((p) => p.name || p.email).join(' · ') || 'Participants unknown'}
              </div>
            </div>
            <div className="person-sub">Updated {formatDate(chat.updatedAt)}</div>
          </div>
          <div className="chat-messages">
            {(chat.messages || []).map((m) => {
              const sender = m.user && typeof m.user === 'object'
                ? m.user
                : (chat.participants || []).find((p) => String(p._id) === String(m.user))
              return (
                <div className="chat-bubble" key={m._id}>
                  <div className="who">
                    {sender?._id ? (
                      <button
                        type="button"
                        className="insights-back"
                        style={{ margin: 0 }}
                        onClick={() => navigate(`/admin/users/${sender._id}`)}
                      >
                        {sender.name || sender.email}
                      </button>
                    ) : 'User'}
                  </div>
                  <div>{m.content}</div>
                  <div className="when">{formatDate(m.createdAt)}</div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </>
  )
}

const OffersTab = ({ propertyId }) => {
  const navigate = useNavigate()
  const { data, isLoading, error } = useAdminPropertyOffers(propertyId, true)
  const offers = data?.data || []

  if (isLoading) return <div className="loading-state">Loading offers…</div>
  if (error) return <div className="error-state">{error.message || 'Failed to load offers'}</div>
  if (offers.length === 0) {
    return (
      <div className="empty-state">
        No offer inquiries or offer-button clicks recorded for this property
      </div>
    )
  }

  return (
    <>
      <h2>Submitted offers & interest</h2>
      <table className="insights-table">
        <thead>
          <tr>
            <th>Buyer</th>
            <th>Type</th>
            <th>Details</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          {offers.map((o, i) => (
            <tr key={i}>
              <td>
                <Person
                  user={o.user}
                  anonLabel={o.visitorId ? `Visitor ${String(o.visitorId).slice(0, 8)}…` : undefined}
                  onClick={o.user?._id ? () => navigate(`/admin/users/${o.user._id}`) : undefined}
                />
              </td>
              <td>
                <span className="badge">
                  {o.kind === 'inquiry' ? 'Offer Inquiry' : 'Offer Button Click'}
                </span>
              </td>
              <td style={{ maxWidth: 360, whiteSpace: 'pre-wrap' }}>
                {o.content || [o.source, o.city, o.region].filter(Boolean).join(' · ') || '—'}
              </td>
              <td>{formatDate(o.at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

const AdminPropertyInsights = () => {
  const { propertyId } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = TABS.some((t) => t.id === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'views'

  const { data, isLoading, error } = useAdminPropertyInsights(propertyId)
  const property = data?.data?.property
  const stats = data?.data?.stats || {}

  const setTab = (id) => {
    setSearchParams({ tab: id }, { replace: true })
  }

  const img = useMemo(() => {
    if (!property?.images?.length) return null
    return property.images[property.mainPhotoIndex || 0]
  }, [property])

  if (isLoading) return <div className="loading-state">Loading property insights…</div>
  if (error || !property) {
    return (
      <div className="error-state">
        {error?.message || 'Property not found'}
        <div style={{ marginTop: '1rem' }}>
          <button className="insights-back" onClick={() => navigate('/admin/properties')}>← Back</button>
        </div>
      </div>
    )
  }

  const owner = property.user
  const cityLine = [property.location?.address?.city, property.location?.address?.state]
    .filter(Boolean)
    .join(', ')

  const statCards = [
    { id: 'views', label: 'Views', value: stats.totalViews || 0, note: `${stats.uniqueViewers || 0} unique` },
    { id: 'saves', label: 'Watchlists', value: stats.saves || 0 },
    { id: 'questions', label: 'Questions', value: stats.questions || 0, note: `${stats.conversations || 0} chats` },
    { id: 'offers', label: 'Offers', value: stats.offers || 0 },
  ]

  return (
    <div className="insights-page">
      <button className="insights-back" onClick={() => navigate(-1)}>← Back</button>

      <div className="insights-hero">
        {img ? (
          <img className="insights-hero-img" src={img} alt={property.title} />
        ) : (
          <div className="insights-hero-ph">No photo</div>
        )}
        <div>
          <h1>{property.title || 'Untitled property'}</h1>
          <p>{cityLine || 'Location unavailable'}</p>
          <div className="insights-meta">
            <span>Status <b>{property.propertyStatus || '—'}</b></span>
            {owner && (
              <button
                type="button"
                className="insights-back"
                style={{ margin: 0 }}
                onClick={() => navigate(`/admin/users/${owner._id || owner}`)}
              >
                Owner: <b>{owner.name || owner.email || 'View profile'}</b>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="insights-stat-grid">
        {statCards.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`insights-stat${tab === s.id ? ' active' : ''}`}
            onClick={() => setTab(s.id)}
          >
            <div className="is-label">{s.label}</div>
            <div className="is-value">{Number(s.value).toLocaleString()}</div>
            {s.note && <div className="person-sub" style={{ marginTop: '0.25rem' }}>{s.note}</div>}
          </button>
        ))}
      </div>

      <div className="insights-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`insights-tab${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="insights-panel">
        {tab === 'views' && <ViewsTab propertyId={propertyId} />}
        {tab === 'saves' && <SavesTab propertyId={propertyId} />}
        {tab === 'questions' && <QuestionsTab propertyId={propertyId} />}
        {tab === 'offers' && <OffersTab propertyId={propertyId} />}
      </div>
    </div>
  )
}

export default AdminPropertyInsights
