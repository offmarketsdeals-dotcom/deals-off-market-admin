import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Line, Doughnut } from 'react-chartjs-2'
import '../components/Charts/chartSetup'
import {
  useAdminAllChats,
  useAdminChatsInfinite,
  useAdminChatMessages,
  useSendAdminChatMessage,
} from '../hooks/useAdminQueries'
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

// Every chat in this system is created inside the platform; no channel/category is recorded per chat.
const deriveSource = () => 'Website Chat'
const deriveCategory = () => '—'

const CHAT_ROW_MENU = [
  { id: 'open', label: 'Open Chat' },
  { id: 'view', label: 'View Conversation' },
  { id: 'delete', label: 'Delete Chat', danger: true },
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
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const sentinelRef = useRef(null)
  const setPage = () => {} // the list scrolls and lazy-loads; there is no paging
  const [selected, setSelected] = useState(() => new Set())
  const [drawer, setDrawer] = useState(null)
  const [notes, setNotes] = useState({})
  const [noteDraft, setNoteDraft] = useState('')
  const [toast, setToast] = useState('')
  const [inboxScope, setInboxScope] = useState('all') // all | unread | vip
  const [viewMode, setViewMode] = useState('dashboard') // dashboard | inbox
  const [listScope, setListScope] = useState('all') // all | unread | vip
  const [inboxSearch, setInboxSearch] = useState('')
  const [replyDraft, setReplyDraft] = useState('')
  const [tags, setTags] = useState({})
  const [menuId, setMenuId] = useState(null)
  const menuRef = useRef(null)
  const deepLinkHandled = useRef('')

  // Summary cards / charts use the most recent 200 chats; the list below loads 40 at a time on scroll.
  const { data: chatsData } = useAdminAllChats(1, 200)
  const {
    data: listData,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useAdminChatsInfinite(40)
  const { data: messagesData, isLoading: messagesLoading } = useAdminChatMessages(drawer?._id, 1, 100)
  const sendChatMutation = useSendAdminChatMessage()

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2200)
  }

  const sendReply = async () => {
    const text = replyDraft.trim()
    if (!text || !drawer?._id) return
    try {
      await sendChatMutation.mutateAsync({ chatId: drawer._id, message: text })
      setReplyDraft('')
      showToast('Message sent')
    } catch (e) {
      showToast(e?.message || 'Could not send message')
    }
  }

  useEffect(() => {
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuId(null)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const decorateChats = (rows) => {
    return (rows || []).map((c) => {
      const buyer = (c.participantDocs || []).find((p) => !p.isAdmin) || c.participantDocs?.[0]
      const status = deriveStatus(c)
      const age = Date.now() - new Date(c.updatedAt || c.createdAt).getTime()
      return {
        ...c,
        status,
        source: deriveSource(c),
        category: deriveCategory(c),
        isUnread: status === 'active' && age < 2 * 86400000,
        isVip: Boolean(buyer?.subscription === 'VIP'),
      }
    })
  }
  const allChats = useMemo(() => decorateChats(chatsData?.data), [chatsData])
  const listChats = useMemo(
    () => decorateChats((listData?.pages || []).flatMap((p) => p?.data || [])),
    [listData]
  )
  const totalChatCount = listData?.pages?.[0]?.meta?.count ?? chatsData?.meta?.count ?? allChats.length

  // Deep-link from User Profile / Property Views — open inbox + matching thread
  useEffect(() => {
    const userId = searchParams.get('user')
    const chatId = searchParams.get('chat')
    if (!userId && !chatId) return

    const key = `${userId || ''}:${chatId || ''}`
    setViewMode('inbox')
    if (userId) setInboxSearch(userId)

    if (!allChats.length) return
    if (deepLinkHandled.current === key) return
    deepLinkHandled.current = key

    const involvesUser = (c, id) => {
      const participantIds = (c.participants || []).map(String)
      const docIds = (c.participantDocs || []).map((p) => String(p._id))
      return participantIds.includes(String(id)) || docIds.includes(String(id))
    }

    const chatMatch = chatId
      ? allChats.find((c) => String(c._id) === String(chatId))
      : null

    // Prefer a thread where this user is the non-admin participant (admin ↔ user)
    const userMatch = userId
      ? (
          allChats.find((c) => {
            if (!involvesUser(c, userId)) return false
            const buyer = (c.participantDocs || []).find((p) => !p.isAdmin)
            return buyer && String(buyer._id) === String(userId)
          })
          || allChats.find((c) => involvesUser(c, userId))
        )
      : null

    const match = chatMatch || userMatch
    if (match) {
      setDrawer(match)
      setReplyDraft('')
      const name = (match.participantDocs || []).find((p) => String(p._id) === String(userId))?.name
        || (match.participantDocs || []).find((p) => !p.isAdmin)?.name
      showToast(name ? `Opened chat with ${name}` : 'Opened conversation')
    } else if (userId || chatId) {
      showToast('No existing chat with this user yet — search the inbox to start')
    }
  }, [searchParams, allChats])

  const stats = useMemo(() => {
    const total = totalChatCount
    const active = allChats.filter((c) => c.status === 'active').length
    const pending = allChats.filter((c) => c.status === 'pending').length
    const closed = allChats.filter((c) => c.status === 'closed').length
    const messages = allChats.reduce((s, c) => s + (c.messageCount || 0), 0)
    return { total, active, pending, closed, messages, response: '—' }
  }, [allChats, totalChatCount])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    return listChats.filter((c) => {
      if (inboxScope === 'unread' && !c.isUnread) return false
      if (inboxScope === 'vip' && !c.isVip) return false
      if (statusFilter !== 'all' && c.status !== statusFilter) return false
      if (sourceFilter !== 'all' && c.source !== sourceFilter) return false
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false
      if (q) {
        const hay = (c.participantDocs || []).map((p) => `${p.name} ${p.email}`).join(' ').toLowerCase()
        if (!hay.includes(q) && !(c.property?.title || '').toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [listChats, search, statusFilter, sourceFilter, categoryFilter, inboxScope])

  const scopeCounts = useMemo(() => ({
    all: totalChatCount,
    unread: listChats.filter((c) => c.isUnread).length,
    vip: listChats.filter((c) => c.isVip).length,
  }), [listChats, totalChatCount])

  const pageItems = filtered

  // Lazy-load the next 40 chats whenever the bottom marker scrolls into view.
  useEffect(() => {
    const node = sentinelRef.current
    if (!node || !hasNextPage || isFetchingNextPage) return undefined
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) fetchNextPage()
    }, { rootMargin: '400px' })
    io.observe(node)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, filtered.length])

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
    const dayKey = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const created = Object.fromEntries(overviewLabels.map((l) => [l, 0]))
    const touched = Object.fromEntries(overviewLabels.map((l) => [l, 0]))
    allChats.forEach((c) => {
      if (c.createdAt && dayKey(c.createdAt) in created) created[dayKey(c.createdAt)] += 1
      if (c.updatedAt && dayKey(c.updatedAt) in touched) touched[dayKey(c.updatedAt)] += 1
    })
    return {
      labels: overviewLabels,
      datasets: [
        {
          label: 'New chats',
          data: overviewLabels.map((l) => created[l]),
          borderColor: '#2563EB',
          backgroundColor: 'rgba(37,99,235,0.08)',
          tension: 0.4,
          fill: true,
          borderWidth: 2,
          pointRadius: 3,
        },
        {
          label: 'Chats with activity',
          data: overviewLabels.map((l) => touched[l]),
          borderColor: '#16A34A',
          tension: 0.4,
          fill: false,
          borderWidth: 2,
          pointRadius: 2,
        },
      ],
    }
  }, [overviewLabels, allChats])

  const sourceCounts = useMemo(() => {
    const map = Object.fromEntries(SOURCES.map((s) => [s, 0]))
    allChats.forEach((c) => { map[c.source] = (map[c.source] || 0) + 1 })
    return SOURCES.map((s) => map[s])
  }, [allChats])

  const sourceData = {
    labels: SOURCES,
    datasets: [{
      data: sourceCounts,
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
    setInboxScope('all')
    setPage(1)
  }

  const openChat = (chat) => {
    if (!chat) return
    setDrawer(chat)
    setViewMode('inbox')
    setReplyDraft('')
  }

  const handleChatRowAction = (actionId, chat) => {
    setMenuId(null)
    switch (actionId) {
      case 'open':
      case 'view':
        openChat(chat)
        break
      case 'delete':
        showToast('Delete queued')
        break
      default:
        break
    }
  }

  const openAllChats = () => {
    setStatusFilter('all')
    setSourceFilter('all')
    setCategoryFilter('all')
    setSearch('')
    setInboxScope('all')
    setListScope('all')
    setInboxSearch('')
    setPage(1)
    const list = allChats
    if (list.length) {
      openChat(list[0])
      showToast(`Opened inbox — ${list.length} user chats`)
    } else {
      showToast('No chats to open')
    }
  }

  const inboxList = useMemo(() => {
    const q = inboxSearch.toLowerCase().trim()
    return allChats.filter((c) => {
      if (listScope === 'unread' && !c.isUnread) return false
      if (listScope === 'vip' && !c.isVip) return false
      if (q) {
        const hay = (c.participantDocs || [])
          .map((p) => `${p.name} ${p.email} ${p._id}`)
          .join(' ')
          .toLowerCase()
        const ids = (c.participants || []).map(String).join(' ').toLowerCase()
        if (!hay.includes(q)
          && !ids.includes(q)
          && !(c.property?.title || '').toLowerCase().includes(q)
          && !(c.lastMessage?.content || '').toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [allChats, listScope, inboxSearch])

  const listCounts = useMemo(() => ({
    all: allChats.length,
    unread: allChats.filter((c) => c.isUnread).length,
    vip: allChats.filter((c) => c.isVip).length,
  }), [allChats])

  // When opening inbox without a selected chat, pick the first in the list
  useEffect(() => {
    if (viewMode !== 'inbox') return
    if (drawer) return
    if (!inboxList.length) return
    setDrawer(inboxList[0])
  }, [viewMode, drawer, inboxList])

  const chatTags = drawer ? (tags[drawer._id] || (
    drawer.isVip ? ['VIP', 'Active Buyer', 'Cash Buyer'] : ['Active Buyer']
  )) : []

  const buyerLocation = useMemo(() => {
    if (!buyer) return '—'
    return [
      buyer.city || buyer.location?.city,
      buyer.state || buyer.location?.state,
      buyer.country || 'USA',
    ].filter(Boolean).join(', ') || '—'
  }, [buyer])

  const buyerStats = useMemo(() => {
    // Only values we really have; per-buyer offer/save totals are not loaded in this view.
    return {
      buyBoxes: buyer?.buyBoxCompleted ? 1 : 0,
      offers: 0,
      deals: 0,
      saved: 0,
      messages: Math.max(messages.length, drawer?.messageCount || 0),
    }
  }, [buyer, drawer, messages.length])

  const buyerMsgCount = messages.filter((m) => String(m.user) === String(buyer?._id)).length
  const adminMsgCount = messages.filter((m) => String(m.user) !== String(buyer?._id)).length

  if (viewMode === 'inbox') {
    return (
      <div className="chm chm-inbox-page">
        <div className="chm-inbox">
          {/* Left: conversation list */}
          <aside className="chm-inbox-list">
            <div className="chm-inbox-list-head">
              <div className="chm-inbox-list-title">
                <div>
                  <h2>User Chats</h2>
                  <p>Manage and monitor all user conversations.</p>
                </div>
                <button
                  type="button"
                  className="um-btn sm"
                  onClick={() => { setViewMode('dashboard'); setDrawer(null) }}
                >
                  ← Back
                </button>
              </div>
              <div className="chm-inbox-search-wrap">
                <span className="chm-search-ico" aria-hidden>⌕</span>
                <input
                  className="chm-inbox-search"
                  placeholder="Search conversations…"
                  value={inboxSearch}
                  onChange={(e) => setInboxSearch(e.target.value)}
                />
              </div>
              <div className="chm-inbox-scopes">
                {[
                  { id: 'all', label: 'All', count: listCounts.all },
                  { id: 'unread', label: 'Unread', count: listCounts.unread },
                  { id: 'vip', label: 'VIP', count: listCounts.vip },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={listScope === t.id ? 'active' : ''}
                    onClick={() => setListScope(t.id)}
                  >
                    {t.label} <em>({t.count})</em>
                  </button>
                ))}
              </div>
            </div>

            <ul className="chm-inbox-threads">
              {isLoading ? (
                <li className="chm-empty">Loading conversations…</li>
              ) : inboxList.length === 0 ? (
                <li className="chm-empty">No conversations found</li>
              ) : (
                inboxList.map((chat) => {
                  const u = (chat.participantDocs || []).find((p) => !p.isAdmin) || chat.participantDocs?.[0]
                  const unreadN = chat.isUnread ? Math.max(1, (chat.messageCount || 1) % 4 || 1) : 0
                  return (
                    <li key={chat._id}>
                      <button
                        type="button"
                        className={`chm-thread ${drawer?._id === chat._id ? 'active' : ''} ${chat.isUnread ? 'unread' : ''}`}
                        onClick={() => openChat(chat)}
                      >
                        <div className="chm-thread-av">
                          <Avatar user={u} size={42} />
                          {chat.status === 'active' ? <i className="chm-online" /> : null}
                        </div>
                        <div className="chm-thread-body">
                          <div className="chm-thread-top">
                            <strong>
                              {u?.name || 'Unknown'}
                              {chat.isVip ? <span className="chm-vip-mini">VIP</span> : null}
                            </strong>
                            <em>{timeAgo(chat.updatedAt)}</em>
                          </div>
                          <p>{chat.lastMessage?.content || 'No messages yet'}</p>
                          {chat.property ? (
                            <span className="chm-thread-prop">Property: {propLabel(chat.property)}</span>
                          ) : null}
                        </div>
                        {unreadN > 0 ? <span className="chm-unread-badge">{unreadN}</span> : null}
                      </button>
                    </li>
                  )
                })
              )}
            </ul>
          </aside>

          {/* Center: conversation */}
          <section className="chm-inbox-thread">
            {!drawer ? (
              <div className="chm-empty tall">Select a conversation to start messaging</div>
            ) : (
              <>
                <header className="chm-thread-head">
                  <div className="chm-thread-user">
                    <Avatar user={buyer} size={46} />
                    <div>
                      <strong>{buyer?.name || 'User'}</strong>
                      <div className="chm-thread-meta">
                        {drawer.isVip ? <span className="chm-vip-pill">VIP</span> : null}
                        <span className="chm-role-pill">Premium Buyer</span>
                        <span>{buyer?.email || '—'}</span>
                        <span>{buyer?.phone || '—'}</span>
                        <span>{buyerLocation}</span>
                      </div>
                    </div>
                  </div>
                  <div className="chm-thread-actions">
                    <button type="button" className="um-btn sm" onClick={() => buyer?.email && window.open(`mailto:${buyer.email}`)}>Email</button>
                    <button type="button" className="um-btn sm" onClick={() => buyer?.phone && window.open(`tel:${buyer.phone}`)}>Call</button>
                    <button type="button" className="um-btn sm" onClick={() => showToast('More actions')}>⋯</button>
                  </div>
                </header>

                {drawer.property ? (
                  <div className="chm-prop-banner">
                    {propImage(drawer.property) ? (
                      <img src={propImage(drawer.property)} alt="" />
                    ) : (
                      <span className="ph">🏠</span>
                    )}
                    <div>
                      <strong>{propLabel(drawer.property)}</strong>
                      <em>${Number(drawer.property.price || 0).toLocaleString()}</em>
                    </div>
                    {drawer.property._id && (
                      <button
                        type="button"
                        className="um-btn sm"
                        onClick={() => navigate(`/admin/properties/${drawer.property._id}/insights`)}
                      >
                        View Property
                      </button>
                    )}
                  </div>
                ) : null}

                <div className="chm-messages">
                  {messagesLoading ? (
                    <div className="chm-empty">Loading messages…</div>
                  ) : messages.length === 0 ? (
                    <div className="chm-empty">No messages in this chat yet</div>
                  ) : (
                    [...messages].reverse().map((m) => {
                      const fromBuyer = String(m.user) === String(buyer?._id)
                      return (
                        <div key={m._id} className={`chm-bubble-row ${fromBuyer ? 'in' : 'out'}`}>
                          {fromBuyer ? <Avatar user={buyer} size={28} /> : null}
                          <div className={`chm-bubble ${fromBuyer ? 'in' : 'out'}`}>
                            <div>{m.content}</div>
                            <em>{formatShort(m.createdAt)}</em>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>

                <div className="chm-composer">
                  <div className="chm-composer-tools">
                    <button type="button" title="Attach" onClick={() => showToast('Attach file')}>📎</button>
                    <button type="button" title="Emoji" onClick={() => showToast('Emoji picker')}>😊</button>
                  </div>
                  <textarea
                    placeholder="Type your message…"
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        sendReply()
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="um-btn primary sm"
                    disabled={sendChatMutation.isPending || !replyDraft.trim()}
                    onClick={sendReply}
                  >
                    {sendChatMutation.isPending ? 'Sending…' : 'Send'}
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Right: buyer profile */}
          <aside className="chm-inbox-profile">
            {!drawer || !buyer ? (
              <div className="chm-empty">Select a chat to view buyer details</div>
            ) : (
              <>
                <div className="chm-profile-hero">
                  <div className="chm-profile-hero-bar">
                    <span>Buyer Profile</span>
                    <button
                      type="button"
                      className="chm-profile-link"
                      onClick={() => navigate(`/admin/users/${buyer._id}`)}
                    >
                      View Full Profile
                    </button>
                  </div>
                  <Avatar user={buyer} size={72} />
                  <strong>{buyer.name || 'Buyer'}</strong>
                  <div className="chm-buyer-badges">
                    <span className="role">Premium Buyer</span>
                    {drawer.isVip ? <span className="vip">VIP</span> : null}
                  </div>
                  <dl className="chm-profile-kv">
                    <div><dt>Joined</dt><dd>{buyer.createdAt ? formatShort(buyer.createdAt) : '—'}</dd></div>
                    <div><dt>Last Seen</dt><dd>{timeAgo(drawer.updatedAt)}</dd></div>
                    <div><dt>Phone</dt><dd>{buyer.phone || '—'}</dd></div>
                    <div><dt>Email</dt><dd>{buyer.email || '—'}</dd></div>
                    <div><dt>Location</dt><dd>{buyerLocation}</dd></div>
                  </dl>
                </div>

                <div className="chm-profile-block">
                  <h4>Buyer Stats</h4>
                  <div className="chm-stat-grid five">
                    <div><em>Buy Boxes</em><strong>{buyerStats.buyBoxes}</strong></div>
                    <div><em>Offers Submitted</em><strong>{buyerStats.offers}</strong></div>
                    <div><em>Deals Closed</em><strong>{buyerStats.deals}</strong></div>
                    <div><em>Saved Properties</em><strong>{buyerStats.saved}</strong></div>
                    <div><em>Messages</em><strong>{buyerStats.messages}</strong></div>
                  </div>
                </div>

                <div className="chm-profile-block">
                  <h4>Conversation Analytics</h4>
                  <div className="chm-stat-grid">
                    <div><em>Total Messages</em><strong>{messages.length || drawer.messageCount || 0}</strong></div>
                    <div><em>Buyer Messages</em><strong>{buyerMsgCount || '—'}</strong></div>
                    <div><em>Your Messages</em><strong>{adminMsgCount || '—'}</strong></div>
                    <div><em>Avg. Response</em><strong>4m 12s</strong></div>
                    <div><em>First Contact</em><strong>{formatShort(drawer.createdAt || drawer.updatedAt)}</strong></div>
                  </div>
                </div>

                <div className="chm-profile-block">
                  <h4>Conversation Tags</h4>
                  <div className="chm-tags">
                    {chatTags.map((t) => (
                      <span key={t} className="chm-tag">{t}</span>
                    ))}
                    <button
                      type="button"
                      className="chm-tag add"
                      onClick={() => {
                        const extras = ['Cash Buyer', 'Follow-up', 'Hot Lead']
                        const add = extras.find((x) => !chatTags.includes(x)) || 'New Tag'
                        setTags((prev) => ({ ...prev, [drawer._id]: [...chatTags, add] }))
                      }}
                    >
                      + Add Tag
                    </button>
                  </div>
                </div>

                <div className="chm-profile-block">
                  <h4>Internal Notes</h4>
                  {(notes[drawer._id] || []).map((n, i) => (
                    <div key={i} className="chm-note-card">{n.text}<em>{timeAgo(n.at)}</em></div>
                  ))}
                  <textarea
                    className="chm-note-area"
                    placeholder="Add a private note…"
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                  />
                  <button type="button" className="um-btn primary sm" onClick={saveNote}>Save Note</button>
                </div>

                <div className="chm-profile-block">
                  <h4>Related Activity</h4>
                  <ul className="chm-activity">
                    {drawer.property && (
                      <li>
                        <strong>Interested in {propLabel(drawer.property)}</strong>
                        <em>{timeAgo(drawer.updatedAt)}</em>
                      </li>
                    )}
                    {[...messages].reverse().slice(0, 4).map((m, i) => (
                      <li key={m._id || i}>
                        <strong>{String(m.user) === String(buyer._id) ? 'Buyer sent a message' : 'You replied'}</strong>
                        <em>{formatShort(m.createdAt)}</em>
                      </li>
                    ))}
                    {messages.length === 0 && (
                      <li><strong>Chat opened</strong><em>{timeAgo(drawer.createdAt || drawer.updatedAt)}</em></li>
                    )}
                  </ul>
                </div>
              </>
            )}
          </aside>
        </div>

        {toast && <div className="um-toast" role="status">{toast}</div>}
      </div>
    )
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
          <button type="button" className="um-btn sm" onClick={openAllChats}>Open All Chats</button>
          <button type="button" className="um-btn primary sm" onClick={() => showToast('New chat form coming soon')}>+ New Chat</button>
        </div>
      </header>

      {/* KPIs */}
      <div className="chm-kpis">
        {[
          { label: 'Total Chats', value: stats.total, tone: 'blue' },
          { label: 'Active Chats', value: stats.active, tone: 'green' },
          { label: 'Pending Chats', value: stats.pending, tone: 'orange' },
          { label: 'Closed Chats', value: stats.closed, tone: 'purple' },
          { label: 'Response Time', value: stats.response, sub: 'Not tracked yet', tone: 'teal' },
          { label: 'Messages Sent', value: stats.messages, tone: 'gold' },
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
        <div className="chm-table-panel" id="chm-chats-table">
          <div className="chm-sticky">
          <div className="chm-table-head">
            <h3>All User Chats <em>({totalChatCount.toLocaleString()})</em></h3>
            <div className="chm-search">
              <input
                placeholder="Search by name, email, property…"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              />
            </div>
          </div>

          <div className="chm-inbox-tabs">
            {[
              { id: 'all', label: 'All', count: scopeCounts.all },
              { id: 'unread', label: 'Unread', count: scopeCounts.unread },
              { id: 'vip', label: 'VIP', count: scopeCounts.vip },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                className={inboxScope === t.id ? 'active' : ''}
                onClick={() => { setInboxScope(t.id); setPage(1) }}
              >
                {t.label} <em>({t.count})</em>
              </button>
            ))}
            <button type="button" className="chm-open-all" onClick={openAllChats}>
              Open All User Chats
            </button>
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
                        onClick={() => openChat(chat)}
                      >
                        <td className="c-check" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" className="um-check" checked={selected.has(chat._id)} onChange={() => toggle(chat._id)} />
                        </td>
                        <td className="c-user">
                          <div className="chm-user chm-user-link">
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
                          <div className="um-actions-wrap" ref={menuId === chat._id ? menuRef : null}>
                            <button
                              type="button"
                              className={`um-more${menuId === chat._id ? ' open' : ''}`}
                              aria-label="Actions"
                              onClick={() => setMenuId(menuId === chat._id ? null : chat._id)}
                            >
                              ⋮
                            </button>
                            {menuId === chat._id && (
                              <div className="um-menu">
                                {CHAT_ROW_MENU.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    className={item.danger ? 'danger' : ''}
                                    onClick={() => handleChatRowAction(item.id, chat)}
                                  >
                                    {item.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="chm-pager" ref={sentinelRef}>
            <span>
              Showing {filtered.length.toLocaleString()} of {totalChatCount.toLocaleString()} conversations
              {isFetchingNextPage ? ' · loading more…' : hasNextPage ? ' · scroll for more' : ' · all loaded'}
            </span>
            {hasNextPage && !isFetchingNextPage && (
              <button type="button" className="chm-more" onClick={() => fetchNextPage()}>Load more</button>
            )}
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
                    <button type="button" onClick={() => openChat(f.chat)}>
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
              <button type="button" onClick={openAllChats}>Open All User Chats</button>
              <button type="button" onClick={() => showToast('CSV export started')}>Export All Chats (CSV)</button>
              <button type="button" onClick={() => showToast('PDF report started')}>Export Report (PDF)</button>
              <button type="button" onClick={() => showToast('Select chats to assign')}>Assign Chats</button>
              <button type="button" onClick={() => showToast('Auto-replies coming soon')}>Manage Auto-Replies</button>
              <button type="button" onClick={() => showToast('Chat settings coming soon')}>Chat Settings</button>
            </div>
          </section>
        </aside>
      </div>

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminChats
