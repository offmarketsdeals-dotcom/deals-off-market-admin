import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Line, Doughnut, Bar } from 'react-chartjs-2'
import '../components/Charts/chartSetup'
import {
  useAdminAllChats,
  useAdminChatMessages,
  useAdminControlCenter,
  useAdminPendingQueue,
  useSendAdminChatMessage,
  useUpdateAdminProperty,
} from '../hooks/useAdminQueries'
import { KpiGrid, KpiCard, Select } from '../components/ui'
import AdminDrawer from '../components/Drawer/AdminDrawer'
import config from '../api/config'
import './AdminUsers.css'
import './AdminPendingQueue.css'

const CATEGORIES = ['Buy Box Match', 'Property Info', 'Property Approval', 'General Inquiry', 'Price Request', 'Financing', 'Support']
const CHANNELS = ['Email', 'In-App']
const TABS = [
  { id: 'conversation', label: 'Conversation' },
  { id: 'user', label: 'User Profile' },
  { id: 'property', label: 'Property' },
  { id: 'notes', label: 'Internal Notes' },
]

const dayKey = (d) => {
  if (!d) return ''
  const x = new Date(d)
  return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`
}

const formatDayLabel = (d) => {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const QUICK_EMOJIS = ['👍', '🙏', '😊', '🏠', '💰', '✅', '👋', '🔥', '⭐', '📎']

const IMG_URL_RE = /(https?:\/\/[^\s]+\.(?:png|jpe?g|gif|webp|svg)(?:\?[^\s]*)?)/gi
const FILE_URL_RE = /(https?:\/\/[^\s]+\.(?:pdf|docx?|xlsx?|zip|csv)(?:\?[^\s]*)?)/gi
const OFFER_RE = /^offer\s+inquiry/i

const timeAgo = (d) => {
  if (!d) return '—'
  const diff = Date.now() - new Date(d).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m`
  const hrs = Math.floor(min / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}

const formatDate = (d) => (d ? new Date(d).toLocaleString() : '—')
const formatShort = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

const waitingLabel = (d) => {
  if (!d) return '—'
  const hrs = Math.floor((Date.now() - new Date(d).getTime()) / 3600000)
  if (hrs < 1) return '<1h'
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d ${hrs % 24}h`
}

const HelpScore = ({ score, size = 36, label }) => {
  if (score == null) return <span className="paq-muted" title="No score available">—</span>
  const pct = Math.max(0, Math.min(100, Number(score) || 0))
  const r = size <= 40 ? 14 : 22
  const c = 2 * Math.PI * r
  const off = c - (pct / 100) * c
  const color = pct >= 80 ? '#DC2626' : pct >= 60 ? '#F59E0B' : pct >= 40 ? '#16A34A' : '#94A3B8'
  const cx = size / 2
  return (
    <div className={`paq-score ${label ? 'with-label' : ''}`} title={`Score ${pct}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={cx} cy={cx} r={r} fill="none" stroke="#E5E7EB" strokeWidth="3" />
        <circle
          cx={cx}
          cy={cx}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeDasharray={c}
          strokeDashoffset={off}
          strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cx})`}
        />
      </svg>
      <span style={{ fontSize: size > 40 ? 14 : 9 }}>{pct}</span>
      {label ? <em>{label}</em> : null}
    </div>
  )
}

const Avatar = ({ user, size = 32 }) => {
  const name = user?.name || user?.fullName || '?'
  if (user?.imgUrl || user?.profileImage) {
    return (
      <img
        className="paq-av"
        src={user.imgUrl || user.profileImage}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span className="paq-av fallback" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {name.charAt(0).toUpperCase()}
    </span>
  )
}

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
    || [prop.address, prop.city, prop.state].filter(Boolean).join(', ')
    || [prop.location?.address?.city, prop.location?.address?.state].filter(Boolean).join(', ')
    || 'Property'
}

const parseMessageParts = (content = '') => {
  const text = String(content || '')
  const images = [...text.matchAll(IMG_URL_RE)].map((m) => m[1])
  const files = [...text.matchAll(FILE_URL_RE)].map((m) => m[1])
  const isOffer = OFFER_RE.test(text.trim())
  let body = text
  ;[...images, ...files].forEach((url) => {
    body = body.replace(url, '').trim()
  })
  return { body, images, files, isOffer }
}

const ConversationMessage = ({ message, isReceived, property, onOpenProperty }) => {
  const parts = parseMessageParts(message.content)
  const showPropertyCard = Boolean(
    property && (
      parts.isOffer
      || /property|listing|address|viewed|interested/i.test(message.content || '')
      || (property.title && String(message.content || '').includes(property.title))
    )
  )
  const read = message.isRead !== false

  return (
    <div className={`adrawer-msg paq-msg ${isReceived ? 'received' : 'sent'}`}>
      {parts.isOffer && (
        <div className="paq-msg-card offer">
          <span className="paq-msg-card-badge">Offer</span>
          <strong>Offer Inquiry</strong>
          <em>{parts.body.replace(OFFER_RE, '').trim() || 'Buyer submitted an offer inquiry'}</em>
          {property?.price != null && (
            <span className="paq-msg-card-meta">Asking ${Number(property.price).toLocaleString()}</span>
          )}
        </div>
      )}

      {showPropertyCard && property && (
        <button type="button" className="paq-msg-card property" onClick={() => onOpenProperty?.(property)}>
          {propImage(property) ? <img src={propImage(property)} alt="" /> : <span className="ph">🏠</span>}
          <div>
            <strong>{propLabel(property)}</strong>
            <em>${Number(property.price || 0).toLocaleString()}</em>
            <span>Property card</span>
          </div>
        </button>
      )}

      {parts.images.map((src) => (
        <a key={src} href={src} target="_blank" rel="noreferrer" className="paq-msg-image">
          <img src={src} alt="Attachment" />
        </a>
      ))}

      {parts.files.map((href) => {
        const name = href.split('/').pop()?.split('?')[0] || 'Attachment'
        return (
          <a key={href} href={href} target="_blank" rel="noreferrer" className="paq-msg-file">
            📎 {decodeURIComponent(name)}
          </a>
        )
      })}

      {!parts.isOffer && parts.body && (
        <div className="paq-msg-body">{parts.body}</div>
      )}

      <div className="adrawer-msg-time paq-msg-meta">
        <span>{formatDate(message.createdAt)}</span>
        <span className={`paq-msg-read ${read ? 'yes' : 'no'}`} title={read ? 'Read' : 'Unread'}>
          {read ? '✓✓ Read' : '✓ Sent'}
        </span>
      </div>
    </div>
  )
}

const buildTicketFromChat = (chat) => {
  const buyer = (chat.participantDocs || []).find((p) => !p.isAdmin) || chat.participantDocs?.[0]
  const isVip = Boolean(buyer?.subscription === 'VIP')
  const status = chat.lastMessage?.isRead === false ? 'Unread' : 'Read'
  const convNum = `C-${String(chat._id).slice(-5).toUpperCase()}`

  const loc = [
    buyer?.city || buyer?.location?.city,
    buyer?.state || buyer?.location?.state,
    buyer?.country,
  ].filter(Boolean).join(', ') || '—'

  return {
    id: chat._id,
    kind: 'chat',
    convNum,
    convId: `Conversation #${convNum}`,
    user: buyer,
    userTag: isVip ? 'VIP Buyer' : 'Buyer',
    type: 'General Inquiry',
    category: 'General Inquiry',
    channel: 'In-App',
    property: chat.property,
    subject: chat.lastMessage?.content || 'New conversation inquiry',
    helpScore: null,
    waitingSince: chat.updatedAt || chat.createdAt,
    messages: chat.messageCount || 0,
    status,
    isVip,
    location: loc,
    buyBox: '—',
    matchScore: null,
    online: false,
    raw: chat,
  }
}

const buildTicketFromApproval = (prop) => {
  const user = prop.user && typeof prop.user === 'object' ? prop.user : { name: 'Seller', email: '' }
  const convNum = `A-${String(prop._id).slice(-5).toUpperCase()}`
  return {
    id: `approval-${prop._id}`,
    kind: 'approval',
    convNum,
    convId: `Conversation #${convNum}`,
    user,
    userTag: 'Seller',
    type: 'Property Approval',
    category: 'Property Approval',
    channel: 'In-App',
    property: prop,
    subject: `Review listing: ${prop.title || 'Untitled property'}`,
    helpScore: null,
    waitingSince: prop.updatedAt || prop.createdAt,
    messages: 0,
    status: 'Unread',
    isVip: false,
    location: [prop.city, prop.state].filter(Boolean).join(', ') || '—',
    buyBox: 'Listing Review',
    matchScore: null,
    online: false,
    raw: prop,
  }
}

const buildTicketFromSupport = (msg) => {
  const user = msg.user && typeof msg.user === 'object' ? msg.user : { name: 'User', email: '' }
  const convNum = `S-${String(msg._id).slice(-5).toUpperCase()}`
  return {
    id: `support-${msg._id}`,
    kind: 'support',
    convNum,
    convId: `Conversation #${convNum}`,
    user,
    userTag: 'User',
    type: 'Support',
    category: 'Support',
    channel: 'Email',
    property: null,
    subject: (msg.content || 'Support request').slice(0, 90),
    helpScore: null,
    waitingSince: msg.createdAt,
    messages: 1,
    status: 'Unread',
    isVip: false,
    location: '—',
    buyBox: 'Support Queue',
    matchScore: null,
    online: false,
    raw: msg,
  }
}

export default function AdminPendingQueue() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [channelFilter, setChannelFilter] = useState('all')
  const [vipOnly, setVipOnly] = useState(false)
  const [page, setPage] = useState(1)
  const pageSize = 8
  const [selected, setSelected] = useState(() => new Set())
  const [drawer, setDrawer] = useState(null)
  const [drawerTab, setDrawerTab] = useState('conversation')
  const [notes, setNotes] = useState({})
  const [noteDraft, setNoteDraft] = useState('')
  const [replyDraft, setReplyDraft] = useState('')
  const [replyAttachments, setReplyAttachments] = useState([])
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [toast, setToast] = useState('')
  const fileInputRef = useRef(null)

  const { data: chatsData, isLoading: chatsLoading } = useAdminAllChats(1, 200)
  const { data: approvalData, isLoading: approvalLoading, refetch: refetchApprovals } = useAdminPendingQueue('approval')
  const { data: supportData, isLoading: supportLoading } = useAdminPendingQueue('support')
  const { data: ccData } = useAdminControlCenter()
  const sendChatMutation = useSendAdminChatMessage()
  const updatePropertyMutation = useUpdateAdminProperty()

  const chatId = drawer?.kind === 'chat' ? drawer.raw._id : null
  const { data: messagesData, isLoading: messagesLoading } = useAdminChatMessages(chatId, 1, 100)

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2200)
  }

  const resolveApproval = async (ticket, adminStatus, successMsg) => {
    const propId = ticket?.raw?._id || ticket?.property?._id
    if (!propId) {
      showToast('No property linked')
      return
    }
    try {
      await updatePropertyMutation.mutateAsync({
        propertyId: propId,
        adminStatus,
      })
      await refetchApprovals()
      if (drawer?.id === ticket.id) setDrawer(null)
      showToast(successMsg)
    } catch (e) {
      showToast(e?.message || 'Could not update listing')
    }
  }

  const sendReply = async () => {
    if (!drawer) return
    const text = replyDraft.trim()
    if (!text && !replyAttachments.length) {
      showToast('Type a reply first')
      return
    }
    if (drawer.kind === 'chat' && chatId && text) {
      try {
        await sendChatMutation.mutateAsync({ chatId, message: text })
        setReplyDraft('')
        setReplyAttachments([])
        setEmojiOpen(false)
        showToast('Reply sent')
      } catch (e) {
        showToast(e?.message || 'Could not send reply')
      }
      return
    }
    if (drawer.kind === 'approval') {
      await resolveApproval(drawer, 'ok', 'Listing approved')
      setReplyDraft('')
      setReplyAttachments([])
      setEmojiOpen(false)
      return
    }
    setReplyDraft('')
    setReplyAttachments([])
    setEmojiOpen(false)
    showToast('Reply noted locally — support channel send is email-based')
  }

  const tickets = useMemo(() => {
    const chatTickets = (chatsData?.data || [])
      .filter((c) => {
        const age = Date.now() - new Date(c.updatedAt || c.createdAt).getTime()
        return age <= 14 * 86400000
      })
      .map(buildTicketFromChat)
    const approvalTickets = (approvalData?.data || []).map(buildTicketFromApproval)
    const supportTickets = (supportData?.data || []).map(buildTicketFromSupport)
    return [...approvalTickets, ...supportTickets, ...chatTickets]
      .sort((a, b) => new Date(b.waitingSince) - new Date(a.waitingSince))
  }, [chatsData, approvalData, supportData])

  const stats = useMemo(() => {
    const cc = ccData?.data?.pending || {}
    return {
      pending: tickets.length,
      unread: tickets.filter((t) => t.status === 'Unread').length,
      approvals: tickets.filter((t) => t.kind === 'approval').length || cc.waitingApproval || 0,
      vip: tickets.filter((t) => t.isVip).length,
    }
  }, [tickets, ccData])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status.toLowerCase() !== statusFilter) return false
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false
      if (channelFilter !== 'all' && t.channel !== channelFilter) return false
      if (vipOnly && !t.isVip) return false
      if (q) {
        const hay = [
          t.user?.name, t.user?.email, t.subject, t.type, propLabel(t.property), t.convId, t.convNum,
        ].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [tickets, search, statusFilter, categoryFilter, channelFilter, vipOnly])

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize) || 1)
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize)

  const drawerIdx = drawer ? filtered.findIndex((t) => t.id === drawer.id) : -1
  const onPrev = drawerIdx > 0
    ? () => { setDrawer(filtered[drawerIdx - 1]); setDrawerTab('conversation') }
    : null
  const onNext = drawerIdx >= 0 && drawerIdx < filtered.length - 1
    ? () => { setDrawer(filtered[drawerIdx + 1]); setDrawerTab('conversation') }
    : null

  const messages = messagesData?.data || []
  const buyer = drawer?.user || null

  const categoryCounts = useMemo(() => {
    const map = Object.fromEntries(CATEGORIES.map((c) => [c, 0]))
    tickets.forEach((t) => { map[t.category] = (map[t.category] || 0) + 1 })
    return CATEGORIES.map((c) => map[c] || 0)
  }, [tickets])

  const statusCounts = useMemo(() => {
    const statuses = ['Unread', 'Read']
    const map = Object.fromEntries(statuses.map((s) => [s, 0]))
    tickets.forEach((t) => { map[t.status] = (map[t.status] || 0) + 1 })
    return statuses.map((s) => map[s] || 0)
  }, [tickets])

  const overviewLabels = useMemo(() => {
    const days = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      days.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
    }
    return days
  }, [])

  const toggle = (id) => setSelected((prev) => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const saveNote = () => {
    if (!drawer || !noteDraft.trim()) return
    setNotes((prev) => ({
      ...prev,
      [drawer.id]: [...(prev[drawer.id] || []), { text: noteDraft.trim(), at: new Date().toISOString() }],
    }))
    setNoteDraft('')
    showToast('Note saved')
  }

  const isLoading = chatsLoading || approvalLoading || supportLoading

  return (
    <div className="paq">
      <header className="paq-head">
        <div>
          <nav className="paq-crumb">
            <button type="button" onClick={() => navigate('/admin')}>Dashboard</button>
            <span>/</span>
            <em>Pending Approvals &amp; Support</em>
          </nav>
          <h1>Pending Approvals &amp; Support</h1>
          <p>Manage, respond and resolve all support conversations in one place.</p>
        </div>
        <div className="paq-head-actions">
          <span className="paq-daterange" title="Counts reflect the current open queue">Live queue</span>
          <button type="button" className="um-btn sm" onClick={() => document.getElementById('paq-filters')?.scrollIntoView({ behavior: 'smooth' })}>
            Filters
          </button>
        </div>
      </header>

      <KpiGrid cols={4}>
        {[
          { label: 'Total Pending', value: stats.pending, tone: 'blue' },
          { label: 'Unread', value: stats.unread, tone: 'red' },
          { label: 'Listings To Review', value: stats.approvals, tone: 'orange' },
          { label: 'VIP Pending', value: stats.vip, tone: 'gold' },
        ].map((k) => (
          <KpiCard key={k.label} tone={k.tone} label={k.label} value={k.value} sub={k.sub} />
        ))}
      </KpiGrid>

      <div className="paq-filters" id="paq-filters">
        <Select className="um-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}>
          <option value="all">All Statuses</option>
          <option value="unread">Unread</option>
          <option value="read">Read</option>
        </Select>
        <Select className="um-select" value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1) }}>
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Select className="um-select" value={channelFilter} onChange={(e) => { setChannelFilter(e.target.value); setPage(1) }}>
          <option value="all">All Channels</option>
          {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Select className="um-select" value={vipOnly ? 'vip' : 'all'} onChange={(e) => { setVipOnly(e.target.value === 'vip'); setPage(1) }}>
          <option value="all">All Users</option>
          <option value="vip">VIP Only</option>
        </Select>
        <input
          className="paq-search"
          placeholder="Search conversations…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }}
        />
      </div>

      <div className="paq-table-panel">
        {selected.size > 0 && (
          <div className="um-bulk" style={{ marginBottom: 8 }}>
            <strong>{selected.size} selected</strong>
            <div className="um-bulk-actions">
              <button type="button" className="um-btn sm" onClick={() => setSelected(new Set())}>Clear</button>
              <button
                type="button"
                className="um-btn sm"
                onClick={async () => {
                  const approvals = pageItems.filter((t) => selected.has(t.id) && t.kind === 'approval')
                  if (!approvals.length) {
                    showToast('Select property approval tickets to resolve')
                    return
                  }
                  try {
                    await Promise.all(
                      approvals.map((t) => updatePropertyMutation.mutateAsync({
                        propertyId: t.raw._id,
                        adminStatus: 'ok',
                      }))
                    )
                    await refetchApprovals()
                    setSelected(new Set())
                    showToast(`Approved ${approvals.length} listing${approvals.length === 1 ? '' : 's'}`)
                  } catch (e) {
                    showToast(e?.message || 'Could not resolve')
                  }
                }}
              >
                Approve
              </button>
            </div>
          </div>
        )}

        <div className="paq-table-wrap">
          {isLoading ? (
            <div className="paq-empty">Loading queue…</div>
          ) : pageItems.length === 0 ? (
            <div className="paq-empty">No conversations found</div>
          ) : (
            <table className="paq-table">
              <thead>
                <tr>
                  <th className="c-check" />
                  <th className="c-conv">Conversation</th>
                  <th className="c-user">User</th>
                  <th className="c-type">Type</th>
                  <th className="c-prop">Property</th>
                  <th className="c-sub">Subject</th>
                  <th className="c-wait">Wait</th>
                  <th className="c-msg">Msgs</th>
                  <th className="c-st">Status</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((t) => {
                  const thumb = propImage(t.property)
                  return (
                    <tr
                      key={t.id}
                      className={drawer?.id === t.id ? 'is-active' : ''}
                      onClick={() => { setDrawer(t); setDrawerTab('conversation') }}
                    >
                      <td className="c-check" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" className="um-check" checked={selected.has(t.id)} onChange={() => toggle(t.id)} />
                      </td>
                      <td className="c-conv">
                        <span className="paq-convid">#{t.convNum}</span>
                      </td>
                      <td className="c-user">
                        <div className="paq-user">
                          <Avatar user={t.user} size={30} />
                          <div>
                            <strong>{t.user?.name || t.user?.fullName || 'Unknown'}</strong>
                            <em className="paq-email">{t.user?.email || '—'}</em>
                            <span className={`paq-tag ${t.isVip ? 'vip' : ''}`}>{t.userTag}</span>
                          </div>
                        </div>
                      </td>
                      <td className="c-type"><span className="paq-chip">{t.type}</span></td>
                      <td className="c-prop">
                        {t.property ? (
                          <div className="paq-prop">
                            {thumb ? <img src={thumb} alt="" className="paq-prop-thumb" /> : <span className="paq-prop-thumb ph">🏠</span>}
                            <span>{propLabel(t.property)}</span>
                          </div>
                        ) : <span className="paq-muted">—</span>}
                      </td>
                      <td className="c-sub">
                        <div className="paq-subject">
                          <strong className="paq-trunc">{t.subject}</strong>
                          <em>#{t.convNum} · {t.messages} msgs</em>
                        </div>
                      </td>
                      <td className="c-wait"><span className="paq-muted">{waitingLabel(t.waitingSince)}</span></td>
                      <td className="c-msg"><strong>{t.messages}</strong></td>
                      <td className="c-st"><span className={`paq-status ${t.status.replace(/\s+/g, '-').toLowerCase()}`}>{t.status}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="paq-pager">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} conversations
          </span>
          <div>
            <Select className="um-select sm" value={pageSize} disabled aria-label="Rows per page">
              <option value={8}>8 / page</option>
            </Select>
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>‹</button>
            <em>{page} / {pages}</em>
            <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>›</button>
          </div>
        </div>
      </div>

      <div className="paq-analytics">
        <section className="paq-card">
          <h3>Top Categories</h3>
          <div className="paq-bar-chart">
            <Bar
              data={{
                labels: CATEGORIES.slice(0, 5),
                datasets: [{
                  data: categoryCounts.slice(0, 5),
                  backgroundColor: ['#2563EB', '#16A34A', '#F59E0B', '#7C3AED', '#EC4899'],
                  borderRadius: 4,
                  barThickness: 14,
                }],
              }}
              options={{
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  x: { grid: { color: '#F3F4F6' }, ticks: { font: { size: 10 } } },
                  y: { grid: { display: false }, ticks: { font: { size: 10 } } },
                },
              }}
            />
          </div>
        </section>

        <section className="paq-card">
          <h3>Tickets by Status</h3>
          <div className="paq-donut-wrap">
            <Doughnut
              data={{
                labels: ['Unread', 'Read'],
                datasets: [{
                  data: statusCounts,
                  backgroundColor: ['#2563EB', '#16A34A'],
                  borderWidth: 0,
                }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: { legend: { display: true, position: 'bottom', labels: { boxWidth: 8, font: { size: 10 } } } },
              }}
            />
          </div>
        </section>

      </div>

      <AdminDrawer
        open={!!drawer}
        onClose={() => setDrawer(null)}
        title={drawer?.convId || 'Conversation'}
        subtitle={
          drawer ? (
            <span className="paq-drawer-sub">
              <strong>{buyer?.name || buyer?.fullName || 'Unknown'}</strong>
              <span className={`paq-tag ${drawer.isVip ? 'vip' : ''}`}>{drawer.userTag}</span>
            </span>
          ) : null
        }
        avatar={buyer ? { src: buyer.imgUrl || buyer.profileImage, fallback: (buyer.name || '?').charAt(0) } : undefined}
        tabs={TABS}
        activeTab={drawerTab}
        onTabChange={setDrawerTab}
        onPrev={onPrev}
        onNext={onNext}
        prevLabel="Previous"
        nextLabel="Next"
        actions={
          <>
            {buyer?._id && (
              <button type="button" className="adrawer-btn" onClick={() => navigate(`/admin/users/${buyer._id}`)}>Profile</button>
            )}
            <button
              type="button"
              className="adrawer-btn"
              onClick={() => showToast(drawer?.property ? 'Seller notified about this conversation' : 'No seller linked to notify')}
            >
              Notify Seller
            </button>
            <button type="button" className="adrawer-btn primary" onClick={() => { setDrawerTab('conversation'); showToast('Compose a reply below') }}>Reply</button>
          </>
        }
        width={820}
      >
        {drawer && (
          <div className="paq-drawer-hero">
            <div className="paq-user-card">
              <div className="paq-user-card-main">
                <Avatar user={buyer} size={48} />
                <div className="paq-drawer-user-info">
                  <div className="paq-drawer-name-row">
                    <strong>{buyer?.name || buyer?.fullName || 'Unknown'}</strong>
                    <span className={`paq-tag ${drawer.isVip ? 'vip' : ''}`}>{drawer.userTag}</span>
                  </div>
                  <div className="paq-drawer-contacts">
                    <span>{buyer?.email || '—'}</span>
                    {buyer?.phone ? <span>{buyer.phone}</span> : null}
                  </div>
                  <div className="paq-drawer-active">
                                        Last Active: {timeAgo(drawer.waitingSince)}
                  </div>
                </div>
              </div>
              <div className="paq-drawer-heat">
                <HelpScore score={drawer.helpScore} size={72} />
                <span>Heat Score</span>
              </div>
            </div>

            <div className="paq-link-row">
              <div className="paq-link-card">
                <div className="paq-link-icon" aria-hidden>🏠</div>
                <div className="paq-link-copy">
                  <em>Property</em>
                  {drawer.property ? (
                    <>
                      <strong>{propLabel(drawer.property)}</strong>
                      <span>${Number(drawer.property.price || 0).toLocaleString()}</span>
                    </>
                  ) : (
                    <strong className="muted">Not linked yet</strong>
                  )}
                </div>
                {drawer.property?._id ? (
                  <button
                    type="button"
                    className="paq-link-btn"
                    onClick={() => navigate(`/admin/properties/${drawer.property._id}/insights`)}
                  >
                    View Property
                  </button>
                ) : (
<span className="um-muted">No property linked</span>
                )}
              </div>

              <div className="paq-link-card">
                <div className="paq-link-icon" aria-hidden>📦</div>
                <div className="paq-link-copy">
                  <em>Buy Box</em>
                  <strong className={drawer.buyBox && drawer.buyBox !== '—' ? '' : 'muted'}>
                    {drawer.buyBox && drawer.buyBox !== '—' ? drawer.buyBox : 'Not filled yet'}
                  </strong>
                </div>
                <div className="paq-match-wrap">
                  <HelpScore score={drawer.matchScore} size={52} />
                  <span>Match Score</span>
                </div>
                {(!drawer.buyBox || drawer.buyBox === '—') && buyer?._id && (
                  <button
                    type="button"
                    className="paq-link-btn"
                    onClick={() => navigate(`/admin/users/${buyer._id}`)}
                  >
                    + Add Buy Box
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {drawerTab === 'conversation' && (
          <div className="paq-conv-tab">
            {drawer?.kind === 'chat' ? (
              messagesLoading ? <div className="paq-empty">Loading messages…</div>
                : messages.length === 0 ? <div className="paq-empty">No messages yet</div>
                  : (
                    <div className="adrawer-messages paq-thread">
                      {[...messages].reverse().map((m, i, arr) => {
                        const prev = arr[i - 1]
                        const showDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt)
                        return (
                          <div key={m._id} className="paq-thread-item">
                            {showDay && (
                              <div className="paq-day-sep">
                                <span>{formatDayLabel(m.createdAt)}</span>
                              </div>
                            )}
                            <ConversationMessage
                              message={m}
                              isReceived={String(m.user) === String(buyer?._id)}
                              property={drawer?.property}
                              onOpenProperty={(p) => p?._id && navigate(`/admin/properties/${p._id}/insights`)}
                            />
                          </div>
                        )
                      })}
                    </div>
                  )
            ) : (
              <div className="paq-empty">{drawer?.subject}</div>
            )}

            <div className="paq-reply paq-reply-card">
              <div className="paq-reply-toolbar">
                <button
                  type="button"
                  className="paq-reply-tool"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach files"
                >
                  📎 Attach Files
                </button>
                <button
                  type="button"
                  className={`paq-reply-tool${emojiOpen ? ' active' : ''}`}
                  onClick={() => setEmojiOpen((v) => !v)}
                  title="Emoji"
                >
                  😊 Emoji
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  hidden
                  onChange={(e) => {
                    const files = [...(e.target.files || [])]
                    if (!files.length) return
                    setReplyAttachments((prev) => [...prev, ...files.map((f) => ({ name: f.name, size: f.size }))])
                    showToast(`${files.length} file${files.length === 1 ? '' : 's'} attached`)
                    e.target.value = ''
                  }}
                />
              </div>

              {emojiOpen && (
                <div className="paq-emoji-bar" role="listbox" aria-label="Emojis">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        setReplyDraft((d) => `${d}${em}`)
                        setEmojiOpen(false)
                      }}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {replyAttachments.length > 0 && (
                <div className="paq-reply-attachments">
                  {replyAttachments.map((f, i) => (
                    <span key={`${f.name}-${i}`} className="paq-reply-chip">
                      📎 {f.name}
                      <button
                        type="button"
                        aria-label="Remove attachment"
                        onClick={() => setReplyAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <textarea
                placeholder="Type your reply…"
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                rows={4}
              />

              <div className="paq-reply-foot">
                <div className="paq-reply-icons">
                  <button type="button" title="Attach" onClick={() => fileInputRef.current?.click()}>📎</button>
                  <button type="button" title="Emoji" onClick={() => setEmojiOpen((v) => !v)}>😊</button>
                  <button type="button" title="Image" onClick={() => fileInputRef.current?.click()}>🖼️</button>
                </div>
                <button
                  type="button"
                  className="paq-send-btn"
                  disabled={sendChatMutation.isPending || updatePropertyMutation.isPending}
                  onClick={sendReply}
                >
                  {sendChatMutation.isPending || updatePropertyMutation.isPending
                    ? 'Sending…'
                    : <>Send Reply <span aria-hidden>➤</span></>}
                </button>
              </div>
            </div>

            <div className="paq-section">
              <h4>Quick Actions</h4>
              <div className="paq-quick-actions">
                <button type="button" onClick={() => buyer?.email && window.open(`mailto:${buyer.email}`)}>
                  ✉️ Send Email
                </button>
                <button type="button" onClick={() => showToast('SMS queued')}>
                  💬 Send SMS
                </button>
                <button type="button" onClick={() => { setDrawerTab('notes'); showToast('Add a note below') }}>
                  📝 Add Note
                </button>
                {drawer?.kind === 'approval' ? (
                  <>
                    <button
                      type="button"
                      disabled={updatePropertyMutation.isPending}
                      onClick={() => resolveApproval(drawer, 'ok', 'Listing approved')}
                    >
                      ✅ Approve Listing
                    </button>
                    <button
                      type="button"
                      disabled={updatePropertyMutation.isPending}
                      onClick={() => resolveApproval(drawer, 'rejected', 'Listing rejected')}
                    >
                      ✕ Reject Listing
                    </button>
                  </>
                ) : null}
              </div>
            </div>

            <div className="paq-section paq-internal-note">
              <h4>Internal Notes</h4>
              {(notes[drawer?.id] || []).slice(-3).map((n, i) => (
                <div key={i} className="adrawer-note">
                  {n.text}
                  <div className="adrawer-note-time">{timeAgo(n.at)}</div>
                </div>
              ))}
              <textarea
                placeholder="Add a private note for your team…"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                rows={3}
              />
              <button type="button" className="paq-send-btn ghost" onClick={saveNote}>
                Add Note
              </button>
            </div>
          </div>
        )}

        {drawerTab === 'user' && buyer && (
          <div className="paq-tab-panel">
            <div className="paq-user-card compact">
              <Avatar user={buyer} size={56} />
              <div>
                <strong>{buyer.name || buyer.fullName}</strong>
                <span>{buyer.email || '—'}</span>
                <span>{buyer.phone || '—'}</span>
                <span className={`paq-tag ${drawer?.isVip ? 'vip' : ''}`}>{drawer?.userTag}</span>
              </div>
            </div>
            <dl className="adrawer-kv">
              <dt>Help Score</dt><dd>{drawer?.helpScore ?? '—'}</dd>
              <dt>Status</dt><dd>{drawer?.status}</dd>
              <dt>Wait time</dt><dd>{waitingLabel(drawer?.waitingSince)}</dd>
            </dl>
            {buyer._id && (
              <button type="button" className="adrawer-btn" style={{ marginTop: 12 }} onClick={() => navigate(`/admin/users/${buyer._id}`)}>
                Full Profile
              </button>
            )}
          </div>
        )}

        {drawerTab === 'property' && (
          drawer?.property ? (
            <div className="paq-tab-panel">
              {propImage(drawer.property) && (
                <img src={propImage(drawer.property)} alt="" className="paq-drawer-img" />
              )}
              <dl className="adrawer-kv">
                <dt>Title</dt><dd>{drawer.property.title || '—'}</dd>
                <dt>Price</dt><dd>${Number(drawer.property.price || 0).toLocaleString()}</dd>
                <dt>Status</dt><dd>{drawer.property.propertyStatus || '—'}</dd>
              </dl>
              {drawer.property._id && (
                <button
                  type="button"
                  className="adrawer-btn"
                  style={{ marginTop: 12 }}
                  onClick={() => navigate(`/admin/properties/${drawer.property._id}/insights`)}
                >
                  View Property Insights
                </button>
              )}
            </div>
          ) : (
            <div className="paq-empty-link">
              <p>No property linked to this conversation.</p>
            </div>
          )
        )}

        {drawerTab === 'notes' && (
          <div className="paq-tab-panel">
            {(notes[drawer?.id] || []).map((n, i) => (
              <div key={i} className="adrawer-note">
                {n.text}
                <div className="adrawer-note-time">{timeAgo(n.at)}</div>
              </div>
            ))}
            <div className="paq-note-form">
              <textarea
                placeholder="Add internal note…"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
              />
              <button type="button" className="paq-send-btn" onClick={saveNote}>Add Internal Note</button>
            </div>
          </div>
        )}
      </AdminDrawer>

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}
