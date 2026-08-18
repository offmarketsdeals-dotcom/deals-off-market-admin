import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  useAdminAllChats,
  useAdminChatMessages,
  useAdminUsers,
  useAdminProperties,
} from '../hooks/useAdminQueries'
import AdminDrawer from '../components/Drawer/AdminDrawer'
import config from '../api/config'
import './AdminUsers.css'

const timeAgo = (d) => {
  if (!d) return '—'
  const diff = Date.now() - new Date(d).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hrs = Math.floor(min / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

const formatDate = (d) => d ? new Date(d).toLocaleString() : '—'

const STATUSES = ['all', 'active', 'resolved', 'pending']
const PRIORITIES = ['all', 'low', 'medium', 'high', 'urgent']

const seed = (str) => String(str || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0)

const derivePriority = (chat) => {
  const h = seed(chat._id)
  if (chat.messageCount >= 10) return 'high'
  if (chat.messageCount >= 5) return 'medium'
  return PRIORITIES[1 + (h % 3)]
}

const deriveHeat = (chat) => {
  let s = 0
  if (chat.messageCount >= 5) s += 30
  if (chat.messageCount >= 10) s += 20
  if (chat.property) s += 15
  const h = seed(chat._id)
  s += h % 25
  return Math.min(100, Math.max(5, s))
}

const deriveStatus = (chat) => {
  const h = seed(chat._id)
  const age = Date.now() - new Date(chat.updatedAt || chat.createdAt).getTime()
  if (age > 7 * 86400000) return 'resolved'
  if (age > 2 * 86400000) return 'pending'
  return 'active'
}

const userType = (user) => {
  if (!user) return 'Guest'
  if (user.isAdmin) return 'Admin'
  if (user.buyBoxCompleted) return 'Investor'
  return 'Buyer'
}

const waitingTime = (chat) => {
  const last = chat.lastMessage?.createdAt || chat.updatedAt
  if (!last) return '—'
  const diff = Date.now() - new Date(last).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}

const TABS = [
  { id: 'conversation', label: 'Conversation' },
  { id: 'buyer', label: 'Buyer Profile' },
  { id: 'property', label: 'Property' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'notes', label: 'Notes' },
]

const KPI_CARDS = [
  { label: 'Total Chats', key: 'total', tone: 'blue' },
  { label: 'Active', key: 'active', tone: 'green' },
  { label: 'Pending', key: 'pending', tone: 'orange' },
  { label: 'Resolved', key: 'resolved', tone: 'purple' },
  { label: 'Avg Messages', key: 'avgMsg', tone: 'teal' },
  { label: 'Urgent', key: 'urgent', tone: 'red' },
  { label: 'VIP Waiting', key: 'vip', tone: 'gold' },
  { label: 'Today', key: 'today', tone: 'indigo' },
]

const AdminChats = () => {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [selected, setSelected] = useState(() => new Set())
  const [drawer, setDrawer] = useState(null)
  const [drawerTab, setDrawerTab] = useState('conversation')
  const [notes, setNotes] = useState({})
  const [noteDraft, setNoteDraft] = useState('')

  const { data: chatsData, isLoading } = useAdminAllChats(1, 200)
  const { data: messagesData, isLoading: messagesLoading } = useAdminChatMessages(drawer?._id, 1, 100)

  const allChats = useMemo(() => {
    return (chatsData?.data || []).map((c) => ({
      ...c,
      priority: derivePriority(c),
      heat: deriveHeat(c),
      status: deriveStatus(c),
      waiting: waitingTime(c),
    }))
  }, [chatsData])

  const stats = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0)
    return {
      total: allChats.length,
      active: allChats.filter((c) => c.status === 'active').length,
      pending: allChats.filter((c) => c.status === 'pending').length,
      resolved: allChats.filter((c) => c.status === 'resolved').length,
      urgent: allChats.filter((c) => c.priority === 'urgent' || c.priority === 'high').length,
      avgMsg: allChats.length ? Math.round(allChats.reduce((s, c) => s + (c.messageCount || 0), 0) / allChats.length) : 0,
      vip: allChats.filter((c) => (c.participantDocs || []).some((p) => p.buyBoxCompleted)).length,
      today: allChats.filter((c) => new Date(c.updatedAt) >= today).length,
    }
  }, [allChats])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    return allChats.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false
      if (priorityFilter !== 'all' && c.priority !== priorityFilter) return false
      if (q) {
        const hay = (c.participantDocs || []).map((p) => `${p.name} ${p.email}`).join(' ').toLowerCase()
        if (!hay.includes(q) && !(c.property?.title || '').toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [allChats, search, statusFilter, priorityFilter])

  const drawerIdx = drawer ? filtered.findIndex((c) => c._id === drawer._id) : -1
  const onPrev = drawerIdx > 0 ? () => { setDrawer(filtered[drawerIdx - 1]); setDrawerTab('conversation') } : null
  const onNext = drawerIdx >= 0 && drawerIdx < filtered.length - 1 ? () => { setDrawer(filtered[drawerIdx + 1]); setDrawerTab('conversation') } : null

  const buyer = useMemo(() => {
    if (!drawer) return null
    return (drawer.participantDocs || []).find((p) => !p.isAdmin) || drawer.participantDocs?.[0] || null
  }, [drawer])

  const messages = messagesData?.data || []

  const toggle = (id) => setSelected((prev) => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const toggleAll = (checked) => {
    setSelected(checked ? new Set(filtered.map((c) => c._id)) : new Set())
  }

  const saveNote = () => {
    if (!drawer || !noteDraft.trim()) return
    const key = drawer._id
    setNotes((prev) => ({
      ...prev,
      [key]: [...(prev[key] || []), { text: noteDraft.trim(), at: new Date().toISOString() }],
    }))
    setNoteDraft('')
  }

  const propImage = (prop) => {
    if (!prop?.images?.length) return null
    const idx = prop.mainPhotoIndex || 0
    const img = prop.images[idx] || prop.images[0]
    if (typeof img === 'string') return img.startsWith('http') ? img : `${config.baseurl}/${img}`
    return img?.url || null
  }

  return (
    <div className="admin-page um-page">
      <div className="admin-page-header">
        <div>
          <h1>User Chats</h1>
          <p>Monitor all platform conversations in one workspace</p>
        </div>
      </div>

      {/* KPIs */}
      <div className="um-kpis">
        {KPI_CARDS.map((k) => (
          <div key={k.key} className={`um-kpi t-${k.tone}`}>
            <span className="um-kpi-label">{k.label}</span>
            <strong>{stats[k.key]}</strong>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="um-toolbar" style={{ marginTop: 14 }}>
        <div className="um-search-wrap">
          <input
            className="um-search"
            placeholder="Search by name, email, property…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="um-filters">
          <select className="um-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            {STATUSES.slice(1).map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
          </select>
          <select className="um-select" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
            <option value="all">All Priorities</option>
            {PRIORITIES.slice(1).map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
          </select>
        </div>
      </div>

      {/* Bulk actions */}
      {selected.size > 0 && (
        <div className="um-bulk" style={{ marginTop: 8 }}>
          <span>{selected.size} selected</span>
          <button type="button" className="um-btn sm" onClick={() => setSelected(new Set())}>Clear</button>
          <button type="button" className="um-btn sm">Resolve</button>
          <button type="button" className="um-btn sm">Assign</button>
          <button type="button" className="um-btn sm">Export</button>
        </div>
      )}

      {/* Table */}
      <div className="um-table-wrap" style={{ marginTop: 12 }}>
        {isLoading ? (
          <div className="um-empty">Loading chats…</div>
        ) : filtered.length === 0 ? (
          <div className="um-empty">No conversations found</div>
        ) : (
          <table className="um-table">
            <thead>
              <tr>
                <th><input type="checkbox" onChange={(e) => toggleAll(e.target.checked)} checked={selected.size === filtered.length && filtered.length > 0} /></th>
                <th>User</th>
                <th>Type</th>
                <th>Property</th>
                <th>Last Message</th>
                <th>Priority</th>
                <th>Heat</th>
                <th>Messages</th>
                <th>Waiting</th>
                <th>Status</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((chat) => {
                const p1 = (chat.participantDocs || []).find((p) => !p.isAdmin) || chat.participantDocs?.[0]
                return (
                  <tr
                    key={chat._id}
                    className={drawer?._id === chat._id ? 'is-active' : ''}
                    onClick={() => { setDrawer(chat); setDrawerTab('conversation') }}
                  >
                    <td onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={selected.has(chat._id)} onChange={() => toggle(chat._id)} />
                    </td>
                    <td>
                      <div className="um-user-cell">
                        <div className="um-av">
                          {p1?.imgUrl ? <img src={p1.imgUrl} alt="" /> : <span>{(p1?.name || '?').charAt(0)}</span>}
                        </div>
                        <div><strong>{p1?.name || 'Unknown'}</strong><div className="um-muted">{p1?.email || ''}</div></div>
                      </div>
                    </td>
                    <td><span className={`um-badge t-${userType(p1) === 'Investor' ? 'green' : 'blue'}`}>{userType(p1)}</span></td>
                    <td>
                      {chat.property ? (
                        <div className="um-prop-cell">
                          {propImage(chat.property) && <img src={propImage(chat.property)} alt="" className="um-prop-thumb" />}
                          <span>{chat.property.title || chat.property.location?.address?.city || 'Property'}</span>
                        </div>
                      ) : <span className="um-muted">—</span>}
                    </td>
                    <td><span className="um-truncate">{chat.lastMessage?.content || '—'}</span></td>
                    <td><span className={`um-priority ${chat.priority}`}>{chat.priority}</span></td>
                    <td><span className="um-heat">{chat.heat}</span></td>
                    <td><strong>{chat.messageCount || 0}</strong></td>
                    <td>{chat.waiting}</td>
                    <td><span className={`um-status ${chat.status}`}>{chat.status}</span></td>
                    <td className="um-muted">{timeAgo(chat.updatedAt)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Drawer */}
      <AdminDrawer
        open={!!drawer}
        onClose={() => setDrawer(null)}
        title={buyer?.name || 'Chat'}
        subtitle={buyer?.email}
        badge={drawer ? <span className={`um-status ${drawer.status}`}>{drawer.status}</span> : null}
        avatar={buyer ? { src: buyer.imgUrl, fallback: (buyer.name || '?').charAt(0) } : undefined}
        tabs={TABS}
        activeTab={drawerTab}
        onTabChange={setDrawerTab}
        onPrev={onPrev}
        onNext={onNext}
        prevLabel="Prev chat"
        nextLabel="Next chat"
        actions={
          <>
            <button type="button" className="adrawer-btn" onClick={() => buyer && navigate(`/admin/users/${buyer._id}`)}>View Profile</button>
            <button type="button" className="adrawer-btn primary">Reply</button>
          </>
        }
        width={720}
      >
        {drawerTab === 'conversation' && (
          <div>
            {messagesLoading ? (
              <div className="um-empty">Loading messages…</div>
            ) : messages.length === 0 ? (
              <div className="um-empty">No messages in this chat</div>
            ) : (
              <div className="adrawer-messages">
                {[...messages].reverse().map((m) => (
                  <div key={m._id} className={`adrawer-msg ${String(m.user) === String(buyer?._id) ? 'received' : 'sent'}`}>
                    <div>{m.content}</div>
                    <div className="adrawer-msg-time">{formatDate(m.createdAt)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {drawerTab === 'buyer' && buyer && (
          <div>
            <div className="adrawer-section">
              <div className="adrawer-section-title">Contact Info</div>
              <dl className="adrawer-kv">
                <dt>Name</dt><dd>{buyer.name}</dd>
                <dt>Email</dt><dd>{buyer.email || '—'}</dd>
                <dt>Phone</dt><dd>{buyer.phone || '—'}</dd>
                <dt>Type</dt><dd>{userType(buyer)}</dd>
                <dt>Buy Box</dt><dd>{buyer.buyBoxCompleted ? 'Completed' : 'Incomplete'}</dd>
                <dt>Joined</dt><dd>{formatDate(buyer.createdAt)}</dd>
              </dl>
            </div>
            <div className="adrawer-actions">
              <button type="button" className="adrawer-btn" onClick={() => navigate(`/admin/users/${buyer._id}`)}>Full Profile</button>
              <button type="button" className="adrawer-btn">Send Email</button>
              <button type="button" className="adrawer-btn">Send SMS</button>
            </div>
          </div>
        )}

        {drawerTab === 'property' && (
          <div>
            {drawer?.property ? (
              <div className="adrawer-section">
                {propImage(drawer.property) && (
                  <img src={propImage(drawer.property)} alt="" style={{ width: '100%', borderRadius: 12, marginBottom: 14, maxHeight: 200, objectFit: 'cover' }} />
                )}
                <dl className="adrawer-kv">
                  <dt>Title</dt><dd>{drawer.property.title || '—'}</dd>
                  <dt>Address</dt><dd>{drawer.property.location?.address?.city || '—'}, {drawer.property.location?.address?.state || ''}</dd>
                  <dt>Price</dt><dd>${Number(drawer.property.price || 0).toLocaleString()}</dd>
                  <dt>Status</dt><dd>{drawer.property.propertyStatus || '—'}</dd>
                </dl>
                <div className="adrawer-actions" style={{ marginTop: 14 }}>
                  <button type="button" className="adrawer-btn" onClick={() => navigate(`/admin/properties/${drawer.property._id}/insights`)}>Analytics</button>
                  <button type="button" className="adrawer-btn" onClick={() => window.open(`${config.weburl}/property/${drawer.property._id}`, '_blank')}>Public Page</button>
                </div>
              </div>
            ) : (
              <div className="um-empty">No property linked to this chat</div>
            )}
          </div>
        )}

        {drawerTab === 'timeline' && (
          <div className="adrawer-timeline">
            {messages.length === 0 ? (
              <div className="um-empty">No activity yet</div>
            ) : (
              [...messages].reverse().slice(0, 20).map((m, i) => (
                <div key={m._id || i} className="adrawer-tl-item">
                  <div className="adrawer-tl-label">
                    {String(m.user) === String(buyer?._id) ? `${buyer?.name || 'Buyer'} sent a message` : 'Admin replied'}
                  </div>
                  <div className="adrawer-tl-time">{formatDate(m.createdAt)}</div>
                </div>
              ))
            )}
          </div>
        )}

        {drawerTab === 'notes' && (
          <div>
            <div className="adrawer-section">
              {(notes[drawer?._id] || []).length === 0 ? (
                <div className="um-empty" style={{ marginBottom: 12 }}>No internal notes yet</div>
              ) : (
                (notes[drawer?._id] || []).map((n, i) => (
                  <div key={i} className="adrawer-note">
                    {n.text}
                    <div className="adrawer-note-time">{timeAgo(n.at)}</div>
                  </div>
                ))
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="um-search"
                style={{ flex: 1 }}
                placeholder="Add internal note…"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && saveNote()}
              />
              <button type="button" className="adrawer-btn primary" onClick={saveNote}>Save</button>
            </div>
          </div>
        )}
      </AdminDrawer>
    </div>
  )
}

export default AdminChats
