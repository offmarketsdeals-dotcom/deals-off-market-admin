import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAdminUserDetails, useAdminUserChats, useAdminControlCenter } from '../hooks/useAdminQueries'
import {
  enrichUser,
  getUserMeta,
  setUserMeta,
  TAG_OPTIONS,
  formatDate,
  timeAgo,
  money,
  tierLabel,
} from '../utils/userAdmin'
import './AdminUsers.css'

const TABS = [
  { id: 'summary', label: 'Summary' },
  { id: 'marketplace', label: 'Marketplace' },
  { id: 'financial', label: 'Financial' },
  { id: 'activity', label: 'Activity' },
  { id: 'communication', label: 'Communication' },
]

const AdminUserProfile = () => {
  const { userId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { data, isLoading, error } = useAdminUserDetails(userId)
  const { data: chatsData } = useAdminUserChats(userId, 1, 20)
  const { data: ccData } = useAdminControlCenter()

  const initialTab = searchParams.get('tab') || 'summary'
  const [tab, setTab] = useState(TABS.some((t) => t.id === initialTab) ? initialTab : 'summary')
  const [notes, setNotes] = useState('')
  const [metaTick, setMetaTick] = useState(0)
  const [toast, setToast] = useState('')

  useEffect(() => {
    const t = searchParams.get('tab')
    if (t && TABS.some((x) => x.id === t)) setTab(t)
  }, [searchParams])

  const changeTab = (id) => {
    setTab(id)
    setSearchParams({ tab: id }, { replace: true })
  }

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2500)
  }

  const payload = data?.data
  const rawUser = payload?.user
  const properties = payload?.properties || []
  const stats = payload?.stats || {}
  const buybox = payload?.buybox
  const chats = chatsData?.data || []

  const tier = ccData?.data?.tierByUser?.[String(userId)] || null

  const user = useMemo(() => {
    if (!rawUser) return null
    void metaTick
    return enrichUser(rawUser, {
      listingCount: stats.propertiesCount ?? properties.length,
      tier,
      meta: getUserMeta(rawUser._id),
    })
  }, [rawUser, stats, properties.length, tier, metaTick])

  useEffect(() => {
    if (user) setNotes(user.notes || '')
  }, [user?._id]) // eslint-disable-line react-hooks/exhaustive-deps

  const patchMeta = (patch) => {
    if (!user) return
    setUserMeta(user._id, patch)
    setMetaTick((t) => t + 1)
  }

  if (isLoading) {
    return (
      <div className="up">
        <div className="up-panel um-empty">Loading profile…</div>
      </div>
    )
  }

  if (error || !user) {
    return (
      <div className="up">
        <button type="button" className="up-back" onClick={() => navigate('/admin/users')}>← Back to users</button>
        <div className="up-panel um-empty">
          <strong>{error?.message || 'User not found'}</strong>
        </div>
      </div>
    )
  }

  const buyboxFields = buybox
    ? Object.entries(buybox).filter(([k]) => !['_id', 'user', '__v', 'createdAt', 'updatedAt'].includes(k))
    : []

  const activityItems = [
    { label: 'Account created', at: user.createdAt, detail: 'Registration completed' },
    { label: 'Profile updated', at: user.updatedAt, detail: 'Last profile change' },
    user.buyBoxCompleted && { label: 'Buy Box completed', at: buybox?.updatedAt || user.updatedAt, detail: 'Buyer criteria saved' },
    ...properties.slice(0, 5).map((p) => ({
      label: 'Listing published',
      at: p.createdAt,
      detail: p.title || 'Untitled property',
    })),
  ].filter(Boolean).sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0))

  return (
    <div className="up">
      <button type="button" className="up-back" onClick={() => navigate('/admin/users')}>
        ← Back to users
      </button>

      <div className="up-hero">
        {user.imgUrl ? (
          <img className="um-avatar xl" src={user.imgUrl} alt="" />
        ) : (
          <span className="um-avatar xl">{(user.name || '?').charAt(0).toUpperCase()}</span>
        )}
        <div className="up-hero-copy">
          <h1>{user.name || 'Unnamed user'}</h1>
          <p>{user.email}{user.phone ? ` · ${user.phone}` : ''}</p>
          <div className="up-hero-badges">
            <span className={`um-badge ${String(user.role).toLowerCase()}`}>{user.role}</span>
            <span className={`um-sub ${String(user.subscription).toLowerCase()}`}>{user.subscription}</span>
            <span className="um-status">
              <i className={`um-dot ${user.status}`} />
              {user.status.charAt(0).toUpperCase() + user.status.slice(1)}
            </span>
            {user.verified && <span className="um-verify yes">✓ Verified</span>}
            {(user.tags || []).map((t) => (
              <span key={t} className="um-tag active">{t}</span>
            ))}
          </div>
        </div>
        <div className="up-hero-actions">
          <button type="button" className="um-btn" onClick={() => user.email && window.open(`mailto:${user.email}`)}>
            Send Email
          </button>
          <button
            type="button"
            className="um-btn"
            onClick={() => {
              patchMeta({ status: user.status === 'suspended' ? null : 'suspended' })
              showToast(user.status === 'suspended' ? 'User reactivated' : 'User suspended')
            }}
          >
            {user.status === 'suspended' ? 'Reactivate' : 'Suspend'}
          </button>
          <button type="button" className="um-btn primary" onClick={() => navigate('/admin/chats')}>
            View Chats
          </button>
        </div>
      </div>

      <div className="up-tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={tab === t.id ? 'active' : ''} onClick={() => changeTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'summary' && (
        <div className="up-panel">
          <div className="up-grid-stats">
            {[
              { tone: 'blue', label: 'Listings', value: stats.propertiesCount ?? 0 },
              { tone: 'teal', label: 'Total Views', value: stats.totalViews ?? 0 },
              { tone: 'pink', label: 'Watchlist', value: stats.watchlistCount ?? 0 },
              { tone: 'purple', label: 'Conversations', value: stats.chatsCount ?? chats.length },
            ].map((s) => (
              <div key={s.label} className={`up-stat t-${s.tone}`}>
                <em>{s.label}</em>
                <strong>{Number(s.value).toLocaleString()}</strong>
              </div>
            ))}
          </div>

          <h3>Basic Information</h3>
          <div className="um-kv" style={{ marginBottom: 20 }}>
            {[
              ['Full Name', user.name || '—'],
              ['Email', user.email || '—'],
              ['Phone', user.phone || '—'],
              ['Role', user.role],
              ['Subscription', `${user.subscription} (${tierLabel(tier)})`],
              ['Status', user.status],
              ['Member Since', formatDate(user.createdAt, true)],
              ['Last Active', timeAgo(user.lastActive)],
              ['Last IP', user.lastIp],
              ['Country', user.country],
              ['Verified', user.verified ? 'Yes' : 'No'],
              ['Buy Box', user.buyBoxCompleted ? 'Completed' : 'Incomplete'],
              ['Deal Alerts', user.dealAlertsEnabled ? 'Enabled' : 'Disabled'],
            ].map(([k, v]) => (
              <div className="um-kv-row" key={k}><span>{k}</span><b>{v}</b></div>
            ))}
          </div>

          <h3>Admin Notes</h3>
          <div className="um-notes">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Internal admin notes…" />
            <div className="um-tags">
              {TAG_OPTIONS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`um-tag${(user.tags || []).includes(tag) ? ' active' : ''}`}
                  onClick={() => {
                    const tags = new Set(user.tags || [])
                    if (tags.has(tag)) tags.delete(tag)
                    else tags.add(tag)
                    patchMeta({ tags: [...tags] })
                  }}
                >
                  {tag}
                </button>
              ))}
            </div>
            <div style={{ marginTop: 10 }}>
              <button
                type="button"
                className="um-btn primary sm"
                onClick={() => {
                  patchMeta({ notes })
                  showToast('Notes saved')
                }}
              >
                Save Notes
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'marketplace' && (
        <div className="up-panel">
          <h3>Listings</h3>
          {properties.length === 0 ? (
            <div className="up-empty">No listings yet</div>
          ) : (
            <div className="up-list" style={{ marginBottom: 24 }}>
              {properties.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  className="up-list-row"
                  onClick={() => navigate(`/admin/properties/${p._id}/insights`)}
                >
                  <div>
                    <strong style={{ display: 'block', fontSize: 13 }}>{p.title || 'Untitled'}</strong>
                    <span className="um-muted">
                      {[p.location?.address?.city, p.location?.address?.state].filter(Boolean).join(', ') || 'Location TBD'}
                    </span>
                  </div>
                  <span className={`um-badge ${p.propertyStatus === 'active' ? 'investor' : 'buyer'}`}>
                    {p.propertyStatus || '—'}
                  </span>
                  <span className="um-num">{(p.totalViews || 0).toLocaleString()} views</span>
                </button>
              ))}
            </div>
          )}

          <h3>Buy Boxes</h3>
          {!buybox ? (
            <div className="up-empty">No buy box on file</div>
          ) : (
            <div className="um-kv" style={{ marginBottom: 24 }}>
              {buyboxFields.map(([key, val]) => (
                <div className="um-kv-row" key={key}>
                  <span>{key}</span>
                  <b>{typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val ?? '—')}</b>
                </div>
              ))}
            </div>
          )}

          <h3>Saved Properties</h3>
          <div className="up-empty" style={{ padding: '20px 12px' }}>
            {stats.watchlistCount
              ? `${stats.watchlistCount} saved properties (open Views for detail)`
              : 'No saved properties yet'}
          </div>

          <h3>Property Matches</h3>
          <div className="up-empty" style={{ padding: '20px 12px' }}>
            Match feed will appear here once buy-box matching logs are exposed to admin.
          </div>
        </div>
      )}

      {tab === 'financial' && (
        <div className="up-panel">
          <div className="up-grid-stats">
            {[
              { tone: 'orange', label: 'Revenue', value: money(user.revenue) },
              { tone: 'green', label: 'Plan', value: user.subscription },
              { tone: 'gold', label: 'Credits', value: '$0' },
              { tone: 'purple', label: 'Coupons', value: '0' },
            ].map((s) => (
              <div key={s.label} className={`up-stat t-${s.tone}`}>
                <em>{s.label}</em>
                <strong style={{ fontSize: typeof s.value === 'string' && s.value.length > 6 ? 18 : 22 }}>{s.value}</strong>
              </div>
            ))}
          </div>

          <h3>Payments</h3>
          <div className="up-empty">No payment ledger yet — Stripe sync will populate this.</div>

          <h3 style={{ marginTop: 20 }}>Invoices</h3>
          <div className="up-empty">No invoices on file.</div>

          <h3 style={{ marginTop: 20 }}>Credits</h3>
          <div className="up-empty">Wallet credits balance: $0.00</div>

          <h3 style={{ marginTop: 20 }}>Coupons</h3>
          <div className="up-empty">No coupons applied.</div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="up-panel">
          <h3>Login History</h3>
          <div className="um-kv" style={{ marginBottom: 20 }}>
            <div className="um-kv-row"><span>Last Active</span><b>{formatDate(user.lastActive, true)}</b></div>
            <div className="um-kv-row"><span>Registered</span><b>{formatDate(user.createdAt, true)}</b></div>
          </div>

          <h3>IP History</h3>
          <div className="um-kv" style={{ marginBottom: 20 }}>
            <div className="um-kv-row"><span>Last IP</span><b>{user.lastIp}</b></div>
            <div className="um-kv-row"><span>Country</span><b>{user.country}</b></div>
          </div>

          <h3>Activity Log</h3>
          {activityItems.length === 0 ? (
            <div className="up-empty">No activity yet</div>
          ) : (
            <div className="up-timeline">
              {activityItems.map((a, i) => (
                <div className="up-tl-item" key={`${a.label}-${i}`}>
                  <span className="up-tl-dot" />
                  <div>
                    <strong style={{ fontSize: 13 }}>{a.label}</strong>
                    <div className="um-muted">{a.detail}</div>
                  </div>
                  <span className="um-muted">{timeAgo(a.at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'communication' && (
        <div className="up-panel">
          <div className="um-quick-grid" style={{ marginBottom: 20, maxWidth: 480 }}>
            <button type="button" className="um-btn" onClick={() => user.email && window.open(`mailto:${user.email}`)}>Emails</button>
            <button type="button" className="um-btn" onClick={() => user.phone && window.open(`sms:${user.phone}`)}>SMS</button>
            <button
              type="button"
              className="um-btn"
              onClick={() => {
                if (!user.phone) return showToast('No phone on file')
                window.open(`https://wa.me/${String(user.phone).replace(/\D/g, '')}`, '_blank')
              }}
            >
              WhatsApp
            </button>
            <button type="button" className="um-btn" onClick={() => navigate('/admin/chats')}>Chat History</button>
          </div>

          <h3>Chat History</h3>
          {chats.length === 0 ? (
            <div className="up-empty">No conversations yet</div>
          ) : (
            <div className="up-list">
              {chats.map((c) => (
                <button
                  key={c._id || c.chatId}
                  type="button"
                  className="up-list-row"
                  onClick={() => navigate('/admin/chats')}
                >
                  <div>
                    <strong style={{ display: 'block', fontSize: 13 }}>
                      {c.otherUser?.name || c.participants?.map((p) => p.name).filter(Boolean).join(', ') || 'Conversation'}
                    </strong>
                    <span className="um-muted">{c.lastMessage?.text || c.lastMessage || 'Open chat'}</span>
                  </div>
                  <span className="um-muted">{c.updatedAt ? timeAgo(c.updatedAt) : ''}</span>
                </button>
              ))}
            </div>
          )}

          <h3 style={{ marginTop: 20 }}>Emails</h3>
          <div className="up-empty">Email log for this user will appear when filtered from Email Report.</div>

          <h3 style={{ marginTop: 20 }}>SMS / WhatsApp</h3>
          <div className="up-empty">SMS & WhatsApp history will appear once messaging logs are connected.</div>
        </div>
      )}

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminUserProfile
