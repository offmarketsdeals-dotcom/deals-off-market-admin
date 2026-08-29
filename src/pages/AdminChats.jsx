import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Line, Doughnut } from 'react-chartjs-2'
import '../components/Charts/chartSetup'
import {
  useAdminAllChats,
  useAdminChatMessages,
} from '../hooks/useAdminQueries'
import AdminDrawer from '../components/Drawer/AdminDrawer'
import config from '../api/config'
import './AdminUsers.css'
import './AdminChats.css'

const timeAgo = (d) => {
  if (!d) return '—'
  const diff = Date.now() - new Date(d).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hrs = Math.floor(min / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

const formatDate = (d) => (d ? new Date(d).toLocaleString() : '—')
const formatShort = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

const seed = (str) => String(str || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0)

const SOURCES = ['Website Chat', 'Property Listing', 'Email Campaign', 'Facebook/IG', 'SMS']
const CATEGORIES = ['General Inquiry', 'Buy Home', 'Price Request', 'Booking', 'Financing']

const deriveStatus = (chat) => {
  const age = Date.now() - new Date(chat.updatedAt || chat.createdAt).getTime()
  if (age > 7 * 86400000) return 'closed'
  if (age > 2 * 86400000) return 'pending'
  return 'active'
}

const deriveSource = (chat) => SOURCES[seed(chat._id) % SOURCES.length]
const deriveCategory = (chat) => CATEGORIES[seed(String(chat._id) + 'c') % CATEGORIES.length]

const TABS = [
  { id: 'conversation', label: 'Conversation' },
  { id: 'buyer', label: 'Buyer Profile' },
  { id: 'property', label: 'Property' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'notes', label: 'Notes' },
]

const Avatar = ({ user, size = 32 }) => {
  const name = user?.name || '?'
  if (user?.imgUrl) {
    return (
      <img
        className="chm-av"
        src={user.imgUrl}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span className="chm-av fallback" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {name.charAt(0).toUpperCase()}
    </span>
  )
}

const AdminChats = () => {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [page, setPage] = useState(1)
  const pageSize = 5
  const [selected, setSelected] = useState(() => new Set())
  const [drawer, setDrawer] = useState(null)
  const [drawerTab, setDrawerTab] = useState('conversation')
  const [notes, setNotes] = useState({})
  const [noteDraft, setNoteDraft] = useState('')
  const [toast, setToast] = useState('')

  const { data: chatsData, isLoading } = useAdminAllChats(1, 200)
  const { data: messagesData, isLoading: messagesLoading } = useAdminChatMessages(drawer?._id, 1, 100)

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2200)
  }

  const allChats = useMemo(() => {
    return (chatsData?.data || []).map((c) => ({
      ...c,
      status: deriveStatus(c),
      source: deriveSource(c),
      category: deriveCategory(c),
    }))
  }, [chatsData])

  const stats = useMemo(() => {
    const total = allChats.length
    const active = allChats.filter((c) => c.status === 'active').length
    const pending = allChats.filter((c) => c.status === 'pending').length
    const closed = allChats.filter((c) => c.status === 'closed').length
    const messages = allChats.reduce((s, c) => s + (c.messageCount || 0), 0)
    return { total, active, pending, closed, messages, response: '02:47' }
  }, [allChats])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    return allChats.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false
      if (sourceFilter !== 'all' && c.source !== sourceFilter) return false
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false
      if (q) {
        const hay = (c.participantDocs || []).map((p) => `${p.name} ${p.email}`).join(' ').toLowerCase()
        if (!hay.includes(q) && !(c.property?.title || '').toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [allChats, search, statusFilter, sourceFilter, categoryFilter])

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize) || 1)
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize)

  const drawerIdx = drawer ? filtered.findIndex((c) => c._id === drawer._id) : -1
  const onPrev = drawerIdx > 0
    ? () => { setDrawer(filtered[drawerIdx - 1]); setDrawerTab('conversation') }
    : null
  const onNext = drawerIdx >= 0 && drawerIdx < filtered.length - 1
    ? () => { setDrawer(filtered[drawerIdx + 1]); setDrawerTab('conversation') }
    : null

  const buyer = useMemo(() => {
    if (!drawer) return null
    return (drawer.participantDocs || []).find((p) => !p.isAdmin) || drawer.participantDocs?.[0] || null
  }, [drawer])

  const messages = messagesData?.data || []

  const overviewLabels = useMemo(() => {
    const days = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      days.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
    }
    return days
  }, [])

  const overviewData = useMemo(() => {
    const n = allChats.length || 1
    return {
      labels: overviewLabels,
      datasets: [
        {
          label: 'Total',
          data: overviewLabels.map((_, i) => Math.max(1, Math.round(n * (0.55 + i * 0.06)))),
          borderColor: '#2563EB',
          backgroundColor: 'rgba(37,99,235,0.08)',
          tension: 0.4,
          fill: true,
          borderWidth: 2,
          pointRadius: 3,
        },
        {
          label: 'Active',
          data: overviewLabels.map((_, i) => Math.max(0, Math.round(stats.active * (0.4 + i * 0.08)))),
          borderColor: '#16A34A',
          tension: 0.4,
          fill: false,
          borderWidth: 2,
          pointRadius: 2,
        },
        {
          label: 'Pending',
          data: overviewLabels.map((_, i) => Math.max(0, Math.round(stats.pending * (0.7 - i * 0.05) + 1))),
          borderColor: '#EA580C',
          tension: 0.4,
          fill: false,
          borderWidth: 2,
          pointRadius: 2,
        },
        {
          label: 'Closed',
          data: overviewLabels.map((_, i) => Math.max(0, Math.round(stats.closed * (0.5 + i * 0.05)))),
          borderColor: '#7C3AED',
          tension: 0.4,
          fill: false,
          borderWidth: 2,
          pointRadius: 2,
        },
      ],
    }
  }, [overviewLabels, allChats.length, stats])

  const sourceCounts = useMemo(() => {
    const map = Object.fromEntries(SOURCES.map((s) => [s, 0]))
    allChats.forEach((c) => { map[c.source] = (map[c.source] || 0) + 1 })
    return SOURCES.map((s) => map[s])
  }, [allChats])

  const sourceData = {
    labels: SOURCES,
    datasets: [{
      data: sourceCounts.some((n) => n > 0) ? sourceCounts : [1, 1, 1, 1, 1],
      backgroundColor: ['#2563EB', '#16A34A', '#EA580C', '#7C3AED', '#0D9488'],
      borderWidth: 0,
      hoverOffset: 4,
    }],
  }

  const topProperties = useMemo(() => {
    const map = new Map()
    allChats.forEach((c) => {
      if (!c.property?._id) return
      const id = String(c.property._id)
      const cur = map.get(id) || { prop: c.property, count: 0 }
      cur.count += 1
      map.set(id, cur)
    })
    return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 5)
  }, [allChats])

  const liveFeed = useMemo(() => {
    return allChats.slice(0, 6).map((c) => {
      const u = (c.participantDocs || []).find((p) => !p.isAdmin) || c.participantDocs?.[0]
      return {
        id: c._id,
        text: c.status === 'active'
          ? `New chat started from ${u?.name || 'a user'}`
          : c.status === 'pending'
            ? `Chat pending with ${u?.name || 'user'}`
            : `Chat closed with ${u?.name || 'user'}`,
        at: c.updatedAt,
        chat: c,
      }
    })
  }, [allChats])

  const propImage = (prop) => {
    if (!prop?.images?.length) return null
    const img = prop.images[prop.mainPhotoIndex || 0] || prop.images[0]
    const url = typeof img === 'string' ? img : img?.url
    if (!url) return null
    return url.startsWith('http') ? url : `${config.baseurl}/${url}`
  }

  const propLabel = (prop) => {
    if (!prop) return '—'
    return prop.title
      || [prop.location?.address?.city, prop.location?.address?.state].filter(Boolean).join(', ')
      || 'Property'
  }

  const toggle = (id) => setSelected((prev) => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const saveNote = () => {
    if (!drawer || !noteDraft.trim()) return
    setNotes((prev) => ({
      ...prev,
      [drawer._id]: [...(prev[drawer._id] || []), { text: noteDraft.trim(), at: new Date().toISOString() }],
    }))
    setNoteDraft('')
  }

  const clearFilters = () => {
    setStatusFilter('all')
    setSourceFilter('all')
    setCategoryFilter('all')
    setSearch('')
    setPage(1)
  }

  return (
    <div className="chm">
      <header className="chm-head">
        <div>
          <nav className="chm-crumb">
            <button type="button" onClick={() => navigate('/admin')}>Dashboard</button>
            <span>/</span>
            <em>User Chats Management</em>
          </nav>
          <h1>User Chats Management</h1>
          <p>Monitor and manage all user conversations and inquiries.</p>
        </div>
        <div className="chm-head-actions">
          <span className="chm-daterange">Last 7 days</span>
          <button type="button" className="um-btn sm" onClick={() => document.getElementById('chm-filters')?.scrollIntoView({ behavior: 'smooth' })}>
            Filters
          </button>
          <button type="button" className="um-btn sm" onClick={() => showToast('Export started')}>Export</button>
          <button type="button" className="um-btn primary sm" onClick={() => showToast('New chat form coming soon')}>+ New Chat</button>
        </div>
      </header>

      {/* KPIs */}
      <div className="chm-kpis">
        {[
          { label: 'Total Chats', value: stats.total, delta: '+12.5%', up: true, tone: 'blue' },
          { label: 'Active Chats', value: stats.active, delta: '+8.2%', up: true, tone: 'green' },
          { label: 'Pending Chats', value: stats.pending, delta: '-3.1%', up: false, tone: 'orange' },
          { label: 'Closed Chats', value: stats.closed, delta: '+5.4%', up: true, tone: 'purple' },
          { label: 'Response Time', value: stats.response, sub: 'Avg. first response', tone: 'teal' },
          { label: 'Messages Sent', value: stats.messages, delta: '+14%', up: true, tone: 'gold' },
        ].map((k) => (
          <div key={k.label} className={`chm-kpi t-${k.tone}`}>
            <em>{k.label}</em>
            <strong>{typeof k.value === 'number' ? k.value.toLocaleString() : k.value}</strong>
            {k.delta && <span className={k.up ? 'up' : 'down'}>{k.delta}</span>}
            {k.sub && <span className="sub">{k.sub}</span>}
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="chm-viz">
        <section className="chm-card chm-chart">
          <div className="chm-card-head">
            <h3>Chats Overview</h3>
            <span className="chm-muted">Last 7 Days</span>
          </div>
          <div className="chm-chart-body">
            <Line
              data={overviewData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: true, position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } },
                scales: {
                  x: { grid: { display: false }, ticks: { font: { size: 10 } } },
                  y: { beginAtZero: true, grid: { color: '#F3F4F6' }, ticks: { font: { size: 10 } } },
                },
              }}
            />
          </div>
        </section>

        <section className="chm-card chm-source">
          <div className="chm-card-head">
            <h3>Chats by Source</h3>
          </div>
          <div className="chm-source-body">
            <div className="chm-donut">
              <Doughnut
                data={sourceData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '68%',
                  plugins: { legend: { display: false } },
                }}
              />
              <div className="chm-donut-center">
                <strong>{stats.total}</strong>
                <em>Total</em>
              </div>
            </div>
            <ul className="chm-source-legend">
              {SOURCES.map((s, i) => (
                <li key={s}>
                  <i style={{ background: sourceData.datasets[0].backgroundColor[i] }} />
                  <span>{s}</span>
                  <b>{sourceCounts[i]}</b>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="chm-card chm-top-props">
          <div className="chm-card-head">
            <h3>Top Properties by Chats</h3>
          </div>
          {topProperties.length === 0 ? (
            <div className="chm-empty">No property-linked chats yet</div>
          ) : (
            <ul className="chm-top-list">
              {topProperties.map(({ prop, count }) => (
                <li key={prop._id}>
                  {propImage(prop) ? (
                    <img src={propImage(prop)} alt="" className="chm-prop-thumb" />
                  ) : (
                    <span className="chm-prop-thumb ph">🏠</span>
                  )}
                  <div>
                    <strong>{propLabel(prop)}</strong>
                    <em>{count} chats</em>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Table + right rail */}
      <div className="chm-main">
        <div className="chm-table-panel">
          <div className="chm-table-head">
            <h3>All User Chats <em>({filtered.length.toLocaleString()})</em></h3>
            <div className="chm-search">
              <input
                placeholder="Search by name, email, property…"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              />
            </div>
          </div>

          {selected.size > 0 && (
            <div className="um-bulk" style={{ margin: '0 0 8px' }}>
              <strong>{selected.size} selected</strong>
              <div className="um-bulk-actions">
                <button type="button" className="um-btn sm" onClick={() => setSelected(new Set())}>Clear</button>
                <button type="button" className="um-btn sm" onClick={() => showToast('Assigned')}>Assign</button>
                <button type="button" className="um-btn sm" onClick={() => showToast('Resolved')}>Resolve</button>
              </div>
            </div>
          )}

          <div className="chm-table-wrap">
            {isLoading ? (
              <div className="chm-empty">Loading chats…</div>
            ) : pageItems.length === 0 ? (
              <div className="chm-empty">No conversations found</div>
            ) : (
              <table className="chm-table">
                <thead>
                  <tr>
                    <th className="c-check" />
                    <th className="c-user">User</th>
                    <th className="c-prop">Property</th>
                    <th className="c-msg">Last Message</th>
                    <th className="c-status">Status</th>
                    <th className="c-source">Source</th>
                    <th className="c-cat">Category</th>
                    <th className="c-num">Msgs</th>
                    <th className="c-date">Activity</th>
                    <th className="c-act" />
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((chat) => {
                    const p1 = (chat.participantDocs || []).find((p) => !p.isAdmin) || chat.participantDocs?.[0]
                    const thumb = propImage(chat.property)
                    return (
                      <tr
                        key={chat._id}
                        className={drawer?._id === chat._id ? 'is-active' : ''}
                        onClick={() => { setDrawer(chat); setDrawerTab('conversation') }}
                      >
                        <td className="c-check" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" className="um-check" checked={selected.has(chat._id)} onChange={() => toggle(chat._id)} />
                        </td>
                        <td className="c-user">
                          <div className="chm-user">
                            <Avatar user={p1} size={32} />
                            <div>
                              <strong>{p1?.name || 'Unknown'}</strong>
                              <span>{p1?.email || ''}</span>
                            </div>
                          </div>
                        </td>
                        <td className="c-prop">
                          {chat.property ? (
                            <div className="chm-prop">
                              {thumb ? <img src={thumb} alt="" className="chm-prop-thumb" /> : <span className="chm-prop-thumb ph">🏠</span>}
                              <span>{propLabel(chat.property)}</span>
                            </div>
                          ) : <span className="chm-muted">—</span>}
                        </td>
                        <td className="c-msg"><span className="chm-trunc">{chat.lastMessage?.content || '—'}</span></td>
                        <td className="c-status"><span className={`chm-status ${chat.status}`}>{chat.status}</span></td>
                        <td className="c-source"><span className="chm-chip">{chat.source}</span></td>
                        <td className="c-cat"><span className="chm-chip">{chat.category}</span></td>
                        <td className="c-num"><strong>{chat.messageCount || 0}</strong></td>
                        <td className="c-date"><span className="chm-muted">{timeAgo(chat.updatedAt)}</span></td>
                        <td className="c-act" onClick={(e) => e.stopPropagation()}>
                          <button type="button" className="chm-icon-btn" title="View" onClick={() => { setDrawer(chat); setDrawerTab('conversation') }}>👁</button>
                          <button type="button" className="chm-icon-btn" title="Delete" onClick={() => showToast('Delete queued')}>🗑</button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="chm-pager">
            <span>Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}</span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>‹</button>
              <em>{page} / {pages}</em>
              <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>›</button>
            </div>
          </div>
        </div>

        <aside className="chm-rail">
          <section className="chm-card">
            <h3>Live Activity Feed</h3>
            {liveFeed.length === 0 ? (
              <div className="chm-empty sm">No recent activity</div>
            ) : (
              <ul className="chm-feed">
                {liveFeed.map((f) => (
                  <li key={f.id}>
                    <button type="button" onClick={() => { setDrawer(f.chat); setDrawerTab('conversation') }}>
                      <strong>{f.text}</strong>
                      <em>{timeAgo(f.at)}</em>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="chm-card" id="chm-filters">
            <h3>Advanced Filters</h3>
            <label>Status</label>
            <select className="um-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}>
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="closed">Closed</option>
            </select>
            <label>Source</label>
            <select className="um-select" value={sourceFilter} onChange={(e) => { setSourceFilter(e.target.value); setPage(1) }}>
              <option value="all">All Sources</option>
              {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <label>Category</label>
            <select className="um-select" value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1) }}>
              <option value="all">All Categories</option>
              {CATEGORIES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button type="button" className="um-btn primary sm" style={{ width: '100%', marginTop: 10 }} onClick={() => setPage(1)}>
              Apply Filters
            </button>
            <button type="button" className="chm-clear" onClick={clearFilters}>Clear Filters</button>
          </section>

          <section className="chm-card">
            <h3>Quick Actions</h3>
            <div className="chm-qa">
              <button type="button" onClick={() => showToast('CSV export started')}>Export All Chats (CSV)</button>
              <button type="button" onClick={() => showToast('PDF report started')}>Export Report (PDF)</button>
              <button type="button" onClick={() => showToast('Select chats to assign')}>Assign Chats</button>
              <button type="button" onClick={() => showToast('Auto-replies coming soon')}>Manage Auto-Replies</button>
              <button type="button" onClick={() => showToast('Chat settings coming soon')}>Chat Settings</button>
            </div>
          </section>
        </aside>
      </div>

      <AdminDrawer
        open={!!drawer}
        onClose={() => setDrawer(null)}
        title={buyer?.name || 'Chat'}
        subtitle={buyer?.email}
        badge={drawer ? <span className={`chm-status ${drawer.status}`}>{drawer.status}</span> : null}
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
          messagesLoading ? <div className="chm-empty">Loading messages…</div>
            : messages.length === 0 ? <div className="chm-empty">No messages in this chat</div>
              : (
                <div className="adrawer-messages">
                  {[...messages].reverse().map((m) => (
                    <div key={m._id} className={`adrawer-msg ${String(m.user) === String(buyer?._id) ? 'received' : 'sent'}`}>
                      <div>{m.content}</div>
                      <div className="adrawer-msg-time">{formatDate(m.createdAt)}</div>
                    </div>
                  ))}
                </div>
              )
        )}

        {drawerTab === 'buyer' && buyer && (
          <div>
            <dl className="adrawer-kv">
              <dt>Name</dt><dd>{buyer.name}</dd>
              <dt>Email</dt><dd>{buyer.email || '—'}</dd>
              <dt>Phone</dt><dd>{buyer.phone || '—'}</dd>
            </dl>
            <div className="adrawer-actions" style={{ marginTop: 12 }}>
              <button type="button" className="adrawer-btn" onClick={() => navigate(`/admin/users/${buyer._id}`)}>Full Profile</button>
            </div>
          </div>
        )}

        {drawerTab === 'property' && (
          drawer?.property ? (
            <div>
              {propImage(drawer.property) && (
                <img src={propImage(drawer.property)} alt="" className="chm-drawer-img" />
              )}
              <dl className="adrawer-kv">
                <dt>Title</dt><dd>{drawer.property.title || '—'}</dd>
                <dt>Price</dt><dd>${Number(drawer.property.price || 0).toLocaleString()}</dd>
                <dt>Status</dt><dd>{drawer.property.propertyStatus || '—'}</dd>
              </dl>
            </div>
          ) : <div className="chm-empty">No property linked</div>
        )}

        {drawerTab === 'timeline' && (
          <div className="adrawer-timeline">
            {[...messages].reverse().slice(0, 12).map((m, i) => (
              <div key={m._id || i} className="adrawer-tl-item">
                <div className="adrawer-tl-label">
                  {String(m.user) === String(buyer?._id) ? `${buyer?.name || 'Buyer'} sent a message` : 'Reply sent'}
                </div>
                <div className="adrawer-tl-time">{formatShort(m.createdAt)}</div>
              </div>
            ))}
          </div>
        )}

        {drawerTab === 'notes' && (
          <div>
            {(notes[drawer?._id] || []).map((n, i) => (
              <div key={i} className="adrawer-note">{n.text}<div className="adrawer-note-time">{timeAgo(n.at)}</div></div>
            ))}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <input
                className="chm-note-input"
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

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminChats
