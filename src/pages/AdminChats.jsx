import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  useAdminAllChats,
  useAdminChatsInfinite,
  useAdminChatMessages,
  useAdminUserDetails,
  useSendAdminChatMessage,
  useUpdateAdminUser,
} from '../hooks/useAdminQueries'
import { useUserNotes, useAddUserNote, useDeleteUserNote } from '../hooks/useAdminUserProfile'
import config from '../api/config'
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

const csvEscape = (v) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const buyerOf = (chat) =>
  (chat?.participantDocs || []).find((p) => !p.isAdmin) || chat?.participantDocs?.[0] || null

/* Inline SVG equivalents of the lucide icons used by the design reference. */
const ICONS = {
  'message-square': <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  radio: (
    <>
      <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
      <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" />
      <circle cx="12" cy="12" r="2" />
      <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" />
      <path d="M19.1 4.9C23 8.8 23 15.1 19.1 19" />
    </>
  ),
  home: (
    <>
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </>
  ),
  crown: (
    <>
      <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" />
      <path d="M5 21h14" />
    </>
  ),
  timer: (
    <>
      <line x1="10" x2="14" y1="2" y2="2" />
      <line x1="12" x2="15" y1="14" y2="11" />
      <circle cx="12" cy="14" r="8" />
    </>
  ),
  send: (
    <>
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </>
  ),
  'messages-square': (
    <>
      <path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z" />
      <path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  'list-filter': (
    <>
      <path d="M3 6h18" />
      <path d="M7 12h10" />
      <path d="M10 18h4" />
    </>
  ),
  'arrow-left': (
    <>
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </>
  ),
  'more-horizontal': (
    <>
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
      <circle cx="5" cy="12" r="1" />
    </>
  ),
  'rotate-cw': (
    <>
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </>
  ),
  download: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </>
  ),
  'chevron-down': <path d="m6 9 6 6 6-6" />,
  paperclip: <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />,
  mail: (
    <>
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </>
  ),
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </>
  ),
  'map-pin': (
    <>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  'user-check': (
    <>
      <path d="m16 11 2 2 4-4" />
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
    </>
  ),
  plus: (
    <>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </>
  ),
  x: (
    <>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </>
  ),
}

const Icon = ({ name, size = 14, className = '' }) => (
  <svg
    className={`chm-ico ${className}`}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {ICONS[name]}
  </svg>
)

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
    <span className="chm-av fallback" style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}>
      {name.charAt(0).toUpperCase()}
    </span>
  )
}

const KPI_TONES = ['sky', 'emerald', 'amber', 'slate', 'violet', 'orange']

const RANGE_OPTIONS = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days' },
  { value: 0, label: 'All time' },
]

const useIsDesktop = () => {
  const query = '(min-width: 1280px)'
  const [match, setMatch] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(query).matches : true))
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return match
}

const AdminChats = () => {
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const [searchParams] = useSearchParams()
  const [selectedId, setSelectedId] = useState(null)
  const [mobileView, setMobileView] = useState('list') // list | thread | profile (below 1280px)
  const [listScope, setListScope] = useState('all') // all | unread | vip
  const [search, setSearch] = useState('')
  const [range, setRange] = useState(7) // days used by Export; 0 = all time
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [advProperty, setAdvProperty] = useState('') // '' | 'yes' | 'no'
  const [advUnread, setAdvUnread] = useState('') // '' | 'unread' | 'read'
  const [replyDraft, setReplyDraft] = useState('')
  const [railTab, setRailTab] = useState('tags') // tags | notes
  const [tagDraft, setTagDraft] = useState(null) // null = closed, string = adding
  const [noteDraft, setNoteDraft] = useState('')
  const [moreOpen, setMoreOpen] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [toast, setToast] = useState('')
  const sentinelRef = useRef(null)
  const streamRef = useRef(null)
  const filtersRef = useRef(null)
  const moreRef = useRef(null)
  const deepLinkHandled = useRef('')
  const toastTimer = useRef(null)

  // KPIs and counts use the most recent 200 chats; the list also loads further pages on scroll.
  const { data: chatsData, refetch: refetchAll } = useAdminAllChats(1, 200)
  const {
    data: listData,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch: refetchList,
  } = useAdminChatsInfinite(40)
  const sendChatMutation = useSendAdminChatMessage()
  const updateUserMutation = useUpdateAdminUser()
  const addNoteMutation = useAddUserNote()
  const deleteNoteMutation = useDeleteUserNote()

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2800)
  }

  const refresh = async () => {
    setSpinning(true)
    try {
      await Promise.all([refetchAll?.(), refetchList?.()])
      showToast('User chats synchronized')
    } catch (e) {
      showToast('Could not refresh chats')
    } finally {
      setSpinning(false)
    }
  }

  useEffect(() => {
    const close = (e) => {
      if (filtersRef.current && !filtersRef.current.contains(e.target)) setFiltersOpen(false)
      if (moreRef.current && !moreRef.current.contains(e.target)) setMoreOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      window.clearTimeout(toastTimer.current)
    }
  }, [])

  // Only real flags are derived: unread (last message unread) and VIP (buyer subscription).
  const decorate = (rows) => (rows || []).map((c) => ({
    ...c,
    isUnread: c.lastMessage?.isRead === false,
    isVip: Boolean(buyerOf(c)?.subscription === 'VIP'),
  }))
  const allChats = useMemo(() => decorate(chatsData?.data), [chatsData])
  const pagedChats = useMemo(
    () => decorate((listData?.pages || []).flatMap((p) => p?.data || [])),
    [listData]
  )
  const totalChatCount = listData?.pages?.[0]?.meta?.count ?? chatsData?.meta?.count ?? allChats.length

  // Union of the 200-chat snapshot and the lazily loaded pages, newest activity first.
  const chats = useMemo(() => {
    const seen = new Set()
    const out = []
    ;[...allChats, ...pagedChats].forEach((c) => {
      if (seen.has(c._id)) return
      seen.add(c._id)
      out.push(c)
    })
    return out.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
  }, [allChats, pagedChats])

  const stats = useMemo(() => ({
    total: totalChatCount,
    unread: allChats.filter((c) => c.isUnread).length,
    withProperty: allChats.filter((c) => c.property).length,
    vip: allChats.filter((c) => c.isVip).length,
    messages: allChats.reduce((s, c) => s + (c.messageCount || 0), 0),
  }), [allChats, totalChatCount])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    return chats.filter((c) => {
      if (listScope === 'unread' && !c.isUnread) return false
      if (listScope === 'vip' && !c.isVip) return false
      if (advProperty === 'yes' && !c.property) return false
      if (advProperty === 'no' && c.property) return false
      if (advUnread === 'unread' && !c.isUnread) return false
      if (advUnread === 'read' && c.isUnread) return false
      if (q) {
        const hay = (c.participantDocs || [])
          .map((p) => `${p.name} ${p.email} ${p._id}`)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)
          && !(c.property?.title || '').toLowerCase().includes(q)
          && !(c.lastMessage?.content || '').toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [chats, listScope, search, advProperty, advUnread])

  const selectedChat = useMemo(
    () => chats.find((c) => c._id === selectedId) || null,
    [chats, selectedId]
  )
  const buyer = useMemo(() => buyerOf(selectedChat), [selectedChat])

  const { data: messagesData, isLoading: messagesLoading } = useAdminChatMessages(selectedChat?._id, 1, 100)
  const { data: buyerDetailsData } = useAdminUserDetails(buyer?._id)
  const { data: notesData, isLoading: notesLoading } = useUserNotes(buyer?._id, Boolean(buyer?._id))

  const buyerDetails = buyerDetailsData?.data
  const buyerUser = buyerDetails?.user
  const buyerStats = buyerDetails?.stats || {}
  const orderedMessages = useMemo(() => [...(messagesData?.data || [])].reverse(), [messagesData])
  const savedTags = buyerUser?.adminTags || []
  const notes = notesData?.data?.notes || []
  const legacyNote = notesData?.data?.legacyNote || null

  const buyerLocation = useMemo(() => {
    if (!buyer) return '—'
    return [
      buyer.city || buyer.location?.city,
      buyer.state || buyer.location?.state,
      buyer.country,
    ].filter(Boolean).join(', ') || '—'
  }, [buyer])

  // Desktop: always have a conversation open. Phones: stay on the list until one is tapped.
  useEffect(() => {
    if (!isDesktop || selectedId || !filtered.length) return
    setSelectedId(filtered[0]._id)
  }, [isDesktop, selectedId, filtered])

  // Deep link from User Profile / Property Views: ?user=<id> or ?chat=<id>
  useEffect(() => {
    const userId = searchParams.get('user')
    const chatId = searchParams.get('chat')
    if (!userId && !chatId) return
    if (!chats.length) return
    const key = `${userId || ''}:${chatId || ''}`
    if (deepLinkHandled.current === key) return
    deepLinkHandled.current = key

    const involvesUser = (c, id) => (c.participants || []).map(String).includes(String(id))
      || (c.participantDocs || []).some((p) => String(p._id) === String(id))
    const byChat = chatId ? chats.find((c) => String(c._id) === String(chatId)) : null
    const byUser = userId
      ? chats.find((c) => {
        const b = (c.participantDocs || []).find((p) => !p.isAdmin)
        return involvesUser(c, userId) && b && String(b._id) === String(userId)
      }) || chats.find((c) => involvesUser(c, userId))
      : null
    const match = byChat || byUser
    if (match) {
      setSelectedId(match._id)
      setMobileView('thread')
      showToast(`Opened chat with ${buyerOf(match)?.name || 'user'}`)
    } else {
      showToast('No existing chat with this user yet')
    }
  }, [searchParams, chats])

  // Lazy-load the next page whenever the end of the list scrolls into view.
  useEffect(() => {
    const node = sentinelRef.current
    if (!node || !hasNextPage || isFetchingNextPage) return undefined
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) fetchNextPage()
    }, { rootMargin: '200px' })
    io.observe(node)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, filtered.length])

  // Keep the thread pinned to the newest message.
  useEffect(() => {
    const el = streamRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [orderedMessages.length, selectedChat?._id])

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

  const openChat = (chat) => {
    setSelectedId(chat._id)
    setReplyDraft('')
    setTagDraft(null)
    setNoteDraft('')
    setMoreOpen(false)
    setMobileView('thread')
  }

  const sendReply = async () => {
    const text = replyDraft.trim()
    if (!text || !selectedChat?._id) return
    try {
      await sendChatMutation.mutateAsync({ chatId: selectedChat._id, message: text })
      setReplyDraft('')
    } catch (e) {
      showToast(e?.message || 'Could not send message')
    }
  }

  const addTag = async () => {
    const t = (tagDraft || '').trim()
    setTagDraft(null)
    if (!t || !buyer?._id) return
    if (!buyerUser) { showToast('Buyer details are still loading'); return }
    if (savedTags.includes(t)) return
    try {
      await updateUserMutation.mutateAsync({ userId: buyer._id, adminTags: [...savedTags, t] })
      showToast(`Tag added: ${t}`)
    } catch (e) {
      showToast(e?.message || 'Could not save tag')
    }
  }

  const removeTag = async (t) => {
    if (!buyer?._id || !buyerUser) return
    try {
      await updateUserMutation.mutateAsync({ userId: buyer._id, adminTags: savedTags.filter((x) => x !== t) })
    } catch (e) {
      showToast(e?.message || 'Could not remove tag')
    }
  }

  const saveNote = async () => {
    const content = noteDraft.trim()
    if (!content || !buyer?._id) return
    try {
      await addNoteMutation.mutateAsync({ userId: buyer._id, content })
      setNoteDraft('')
      showToast('Note saved to buyer profile')
    } catch (e) {
      showToast(e?.message || 'Could not save note')
    }
  }

  const deleteNote = async (noteId) => {
    if (!buyer?._id) return
    if (!window.confirm('Delete this note? This cannot be undone.')) return
    try {
      await deleteNoteMutation.mutateAsync({ userId: buyer._id, noteId })
    } catch (e) {
      showToast(e?.message || 'Could not delete note')
    }
  }

  const exportCsv = () => {
    const cutoff = range === 0 ? 0 : Date.now() - range * 86400000
    const list = filtered.filter((c) => !cutoff || new Date(c.updatedAt || 0).getTime() >= cutoff)
    if (!list.length) { showToast('Nothing to export for this range'); return }
    const header = ['User', 'Email', 'Property', 'Last Message', 'Status', 'Category', 'Messages', 'Updated']
    const lines = list.map((c) => {
      const u = buyerOf(c)
      return [
        u?.name || '',
        u?.email || '',
        c.property?.title || '',
        c.lastMessage?.content || '',
        c.isUnread ? 'Unread' : 'Read',
        c.property ? 'Property' : 'General',
        c.messageCount || 0,
        c.updatedAt ? new Date(c.updatedAt).toISOString() : '',
      ].map(csvEscape).join(',')
    })
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `user-chats-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
    showToast(`Exported ${list.length} conversation${list.length === 1 ? '' : 's'}`)
  }

  const copyEmail = async () => {
    setMoreOpen(false)
    if (!buyer?.email) { showToast('No email on this buyer'); return }
    try {
      await navigator.clipboard.writeText(buyer.email)
      showToast('Email copied')
    } catch (e) {
      showToast('Could not copy email')
    }
  }

  const activeFilterCount = (advProperty ? 1 : 0) + (advUnread ? 1 : 0)

  const kpis = [
    { label: 'Total Chats', value: stats.total, sub: 'All logged conversations', icon: 'message-square' },
    { label: 'Unread Chats', value: stats.unread, sub: 'Awaiting a reply', icon: 'radio' },
    { label: 'Property Chats', value: stats.withProperty, sub: 'Linked to a listing', icon: 'home' },
    { label: 'VIP Threads', value: stats.vip, sub: 'VIP subscription buyers', icon: 'crown' },
    { label: 'Response Time', value: '—', sub: 'Not tracked yet', icon: 'timer' },
    { label: 'Messages Sent', value: stats.messages, sub: 'Across loaded chats', icon: 'send' },
  ]

  const scopeTabs = [
    { id: 'all', label: 'All', count: totalChatCount },
    { id: 'unread', label: 'Unread', count: stats.unread },
    { id: 'vip', label: 'VIP', count: stats.vip },
  ]

  const derivedTags = [
    ...(selectedChat?.isVip ? ['VIP'] : []),
    ...(buyer?.subscription && buyer.subscription !== 'VIP' ? [buyer.subscription] : []),
  ]

  const profileRows = [
    { icon: 'user-check', label: 'Joined', value: buyer?.createdAt ? formatShort(buyer.createdAt) : '—' },
    { icon: 'clock', label: 'Last Seen', value: buyerUser?.lastLoginAt ? timeAgo(buyerUser.lastLoginAt) : '—' },
    { icon: 'phone', label: 'Phone', value: buyer?.phone || '—' },
    { icon: 'mail', label: 'Email', value: buyer?.email || '—', trunc: true },
    { icon: 'map-pin', label: 'Location', value: buyerLocation },
  ]

  const buyerStatTiles = [
    { label: 'Buy Boxes', value: buyerDetails ? (buyerDetails.buybox || buyerStats.buyBoxCompleted ? 1 : 0) : '—' },
    { label: 'Offers', value: buyerStats.offersCount ?? '—' },
    { label: 'Properties', value: buyerDetails ? (buyerDetails.properties?.length ?? buyerStats.propertiesCount ?? 0) : '—' },
    { label: 'Saved', value: buyerStats.watchlistCount ?? '—' },
  ]

  return (
    <div className="chm">
      {/* Header */}
      <div className="chm-head">
        <div className="chm-head-l">
          <nav className="chm-crumb">
            <button type="button" onClick={() => navigate('/admin')}>Dashboard</button>
            <span>/</span>
            <em>User Chats Management</em>
          </nav>
          <h1>User Chats Management</h1>
          <p>Monitor and manage all user conversations and inquiries.</p>
        </div>
        <div className="chm-head-actions">
          <label className="chm-select" title="Date range used when exporting conversations">
            <span className="sr-only">Date range</span>
            <select
              aria-label="Select date range"
              value={String(range)}
              onChange={(e) => setRange(Number(e.target.value))}
            >
              {RANGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <Icon name="chevron-down" size={16} className="chm-select-ico" />
          </label>
          <button type="button" className="chm-btn" onClick={refresh} aria-label="Refresh chats">
            <Icon name="rotate-cw" size={16} className={spinning ? 'chm-spin' : ''} />
            Refresh
          </button>
          <div className="chm-pop-wrap" ref={filtersRef}>
            <button
              type="button"
              className={`chm-btn ${activeFilterCount ? 'on' : ''}`}
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((v) => !v)}
            >
              <Icon name="list-filter" size={16} />
              Filters
              {activeFilterCount ? <i className="chm-btn-count">{activeFilterCount}</i> : null}
            </button>
            {filtersOpen && (
              <div className="chm-pop" role="dialog" aria-label="Conversation filters">
                <label>
                  Property link
                  <select value={advProperty} onChange={(e) => setAdvProperty(e.target.value)}>
                    <option value="">Any</option>
                    <option value="yes">Has property</option>
                    <option value="no">No property</option>
                  </select>
                </label>
                <label>
                  Read status
                  <select value={advUnread} onChange={(e) => setAdvUnread(e.target.value)}>
                    <option value="">Any</option>
                    <option value="unread">Unread</option>
                    <option value="read">Read</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="chm-pop-reset"
                  disabled={!activeFilterCount}
                  onClick={() => { setAdvProperty(''); setAdvUnread('') }}
                >
                  Reset filters
                </button>
              </div>
            )}
          </div>
          <button type="button" className="chm-btn" onClick={exportCsv}>
            <Icon name="download" size={16} />
            Export
          </button>
        </div>
      </div>

      {/* KPI row */}
      <section aria-label="User Chats KPI Metrics" className="chm-kpis">
        {kpis.map((k, i) => (
          <div key={k.label} className={`chm-kpi t-${KPI_TONES[i]}`}>
            <div className="chm-kpi-top">
              <span className="chm-kpi-label">{k.label}</span>
              <span className="chm-kpi-ico"><Icon name={k.icon} size={16} /></span>
            </div>
            <div className="chm-kpi-value">{typeof k.value === 'number' ? k.value.toLocaleString() : k.value}</div>
            <div className="chm-kpi-sub">{k.sub}</div>
          </div>
        ))}
      </section>

      {/* Three-column workspace */}
      <section aria-label="Chat workspace" className="chm-cols" data-view={mobileView}>
        {/* Left: conversation list */}
        <div className="chm-card chm-col-list">
          <div className="chm-list-head">
            <h2>User Chats</h2>
            <div className="chm-field">
              <Icon name="search" size={16} className="chm-field-ico" />
              <input
                type="text"
                placeholder="Search conversations..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search conversations"
              />
            </div>
            <div className="chm-pills">
              {scopeTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={listScope === t.id ? 'active' : ''}
                  onClick={() => setListScope(t.id)}
                >
                  {t.label} <em>{t.count}</em>
                </button>
              ))}
            </div>
          </div>

          <ul className="chm-threads">
            {isLoading ? (
              <li className="chm-empty">Loading conversations…</li>
            ) : filtered.length === 0 ? (
              <li className="chm-empty">No conversations found</li>
            ) : (
              filtered.map((chat) => {
                const u = buyerOf(chat)
                return (
                  <li key={chat._id}>
                    <button
                      type="button"
                      className={`chm-thread ${selectedId === chat._id ? 'active' : ''} ${chat.isUnread ? 'unread' : ''}`}
                      onClick={() => openChat(chat)}
                    >
                      <Avatar user={u} size={40} />
                      <div className="chm-thread-body">
                        <div className="chm-thread-top">
                          <span className="chm-thread-name">
                            {u?.name || 'Unknown'}
                            {chat.isVip ? <span className="chm-vip-mini">VIP</span> : null}
                          </span>
                          <span className="chm-thread-time">
                            {chat.isUnread ? <i className="chm-unread-dot" title="Unread" /> : null}
                            {timeAgo(chat.updatedAt)}
                          </span>
                        </div>
                        <div className="chm-thread-last">{chat.lastMessage?.content || 'No messages yet'}</div>
                        {chat.property ? (
                          <div className="chm-thread-prop">Property: {propLabel(chat.property)}</div>
                        ) : null}
                      </div>
                    </button>
                  </li>
                )
              })
            )}
            {hasNextPage ? (
              <li className="chm-more" ref={sentinelRef}>
                {isFetchingNextPage ? 'Loading more…' : (
                  <button type="button" onClick={() => fetchNextPage()}>Load more conversations</button>
                )}
              </li>
            ) : null}
          </ul>
        </div>

        {/* Centre: chat window */}
        <div className="chm-card chm-col-thread">
          {!selectedChat ? (
            <div className="chm-nochat">
              <Icon name="messages-square" size={44} />
              <strong>Select a conversation</strong>
              <span>Pick a chat from the list to start messaging.</span>
            </div>
          ) : (
            <>
              <div className="chm-thread-head">
                <button
                  type="button"
                  className="chm-icon-btn chm-only-small"
                  aria-label="Back to conversations"
                  onClick={() => setMobileView('list')}
                >
                  <Icon name="arrow-left" size={18} />
                </button>
                <Avatar user={buyer} size={46} />
                <div className="chm-thread-user">
                  <h3>{buyer?.name || 'User'}</h3>
                  <div className="chm-thread-meta">{buyer?.email || '—'}</div>
                </div>
                <div className="chm-thread-actions">
                  <button
                    type="button"
                    className="chm-soft-btn"
                    disabled={!buyer?.email}
                    onClick={() => { window.location.href = `mailto:${buyer.email}` }}
                  >
                    <Icon name="mail" size={14} /> Email
                  </button>
                  <button
                    type="button"
                    className="chm-soft-btn"
                    disabled={!buyer?.phone}
                    title={buyer?.phone ? undefined : 'No phone number on file'}
                    onClick={() => { window.location.href = `tel:${buyer.phone}` }}
                  >
                    <Icon name="phone" size={14} /> Call
                  </button>
                  <button
                    type="button"
                    className="chm-icon-btn chm-only-small"
                    aria-label="Buyer profile"
                    onClick={() => setMobileView('profile')}
                  >
                    <Icon name="info" size={18} />
                  </button>
                  <div className="chm-pop-wrap" ref={moreRef}>
                    <button
                      type="button"
                      className="chm-icon-btn"
                      aria-label="More thread options"
                      aria-expanded={moreOpen}
                      onClick={() => setMoreOpen((v) => !v)}
                    >
                      <Icon name="more-horizontal" size={18} />
                    </button>
                    {moreOpen && (
                      <div className="chm-menu">
                        <button
                          type="button"
                          disabled={!buyer?._id}
                          onClick={() => buyer?._id && navigate(`/admin/users/${buyer._id}`)}
                        >
                          View Buyer Profile
                        </button>
                        {selectedChat.property?._id ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/properties/${selectedChat.property._id}/insights`)}
                          >
                            View Property
                          </button>
                        ) : null}
                        <button type="button" onClick={copyEmail}>Copy Email</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {selectedChat.property ? (
                <div className="chm-prop-banner">
                  <div className="chm-prop-banner-l">
                    {propImage(selectedChat.property) ? (
                      <img src={propImage(selectedChat.property)} alt="" />
                    ) : (
                      <span className="ph"><Icon name="home" size={18} /></span>
                    )}
                    <div>
                      <div className="chm-prop-name">{propLabel(selectedChat.property)}</div>
                      {selectedChat.property.price ? (
                        <div className="chm-prop-price">${Number(selectedChat.property.price).toLocaleString()}</div>
                      ) : null}
                    </div>
                  </div>
                  {selectedChat.property._id ? (
                    <button
                      type="button"
                      className="chm-white-btn"
                      onClick={() => navigate(`/admin/properties/${selectedChat.property._id}/insights`)}
                    >
                      View Property
                    </button>
                  ) : null}
                </div>
              ) : null}

              <div className="chm-stream" ref={streamRef}>
                {messagesLoading ? (
                  <div className="chm-stream-empty"><span>Loading messages…</span></div>
                ) : orderedMessages.length === 0 ? (
                  <div className="chm-stream-empty">
                    <Icon name="messages-square" size={52} />
                    <strong>No messages in this chat yet</strong>
                    <span>Start the conversation by sending a message below.</span>
                  </div>
                ) : (
                  orderedMessages.map((m) => {
                    const fromBuyer = String(m.user) === String(buyer?._id)
                    return (
                      <div key={m._id} className={`chm-bubble-row ${fromBuyer ? 'in' : 'out'}`}>
                        <div className={`chm-bubble ${fromBuyer ? 'in' : 'out'}`}>
                          <div className="chm-bubble-text">{m.content}</div>
                          <div className="chm-bubble-time">{formatShort(m.createdAt)}</div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <div className="chm-composer">
                <button
                  type="button"
                  className="chm-clip"
                  disabled
                  title="Attachments are not supported yet"
                  aria-label="Attach file (not supported yet)"
                >
                  <Icon name="paperclip" size={18} />
                </button>
                <input
                  type="text"
                  placeholder="Write a message..." aria-label="Write a message"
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
                  className="chm-gold"
                  disabled={sendChatMutation.isPending || !replyDraft.trim()}
                  onClick={sendReply}
                >
                  <span>{sendChatMutation.isPending ? 'Sending…' : 'Send'}</span>
                  <Icon name="send" size={16} />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Right: buyer profile, stats, tags / notes */}
        <aside className="chm-col-rail">
          {!selectedChat || !buyer ? (
            <div className="chm-card chm-nochat sm">
              <button type="button" className="chm-back-link chm-only-small" onClick={() => setMobileView('list')}>
                <Icon name="arrow-left" size={14} /> Conversations
              </button>
              <span>Select a chat to view buyer details.</span>
            </div>
          ) : (
            <>
              <div className="chm-card chm-pad">
                <button type="button" className="chm-back-link chm-only-small" onClick={() => setMobileView('thread')}>
                  <Icon name="arrow-left" size={14} /> Back to chat
                </button>
                <div className="chm-rail-head">
                  <h3>Buyer Profile</h3>
                  <button type="button" className="chm-link" onClick={() => navigate(`/admin/users/${buyer._id}`)}>
                    View Full Profile
                  </button>
                </div>
                <div className="chm-profile-hero">
                  <Avatar user={buyer} size={56} />
                  <div className="chm-profile-name">{buyer.name || 'Buyer'}</div>
                </div>
                <dl className="chm-kv">
                  {profileRows.map((r) => (
                    <div key={r.label}>
                      <dt><Icon name={r.icon} size={16} />{r.label}</dt>
                      <dd className={r.trunc ? 'trunc' : ''} title={r.trunc ? r.value : undefined}>{r.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="chm-card chm-pad">
                <h3>Buyer Stats</h3>
                <div className="chm-stat-grid">
                  {buyerStatTiles.map((s) => (
                    <div key={s.label}>
                      <div className="chm-stat-label">{s.label}</div>
                      <div className="chm-stat-value">{s.value}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="chm-card chm-tabcard">
                <div className="chm-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={railTab === 'tags'}
                    className={railTab === 'tags' ? 'active' : ''}
                    onClick={() => setRailTab('tags')}
                  >
                    Conversation Tags
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={railTab === 'notes'}
                    className={railTab === 'notes' ? 'active' : ''}
                    onClick={() => setRailTab('notes')}
                  >
                    Internal Notes{notes.length ? ` (${notes.length})` : ''}
                  </button>
                </div>

                {railTab === 'tags' ? (
                  <div className="chm-tags">
                    {derivedTags.map((t) => <span key={`d-${t}`} className="chm-tag">{t}</span>)}
                    {savedTags.map((t) => (
                      <span key={t} className="chm-tag">
                        {t}
                        <button type="button" aria-label={`Remove tag ${t}`} onClick={() => removeTag(t)}>
                          <Icon name="x" size={12} />
                        </button>
                      </span>
                    ))}
                    {tagDraft === null ? (
                      <button type="button" className="chm-tag add" onClick={() => setTagDraft('')}>
                        <Icon name="plus" size={14} /> Add Tag
                      </button>
                    ) : (
                      <input
                        className="chm-tag-input"
                        autoFocus
                        maxLength={30}
                        placeholder="Tag name" aria-label="Tag name"
                        value={tagDraft}
                        onChange={(e) => setTagDraft(e.target.value)}
                        onBlur={addTag}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') addTag()
                          if (e.key === 'Escape') setTagDraft(null)
                        }}
                      />
                    )}
                  </div>
                ) : (
                  <div className="chm-notes">
                    <div className="chm-notes-list">
                      {notesLoading ? (
                        <div className="chm-note-empty">Loading notes…</div>
                      ) : notes.length === 0 && !legacyNote ? (
                        <div className="chm-note-empty">No internal notes yet.</div>
                      ) : null}
                      {notes.map((n) => (
                        <div key={n._id} className="chm-note-card">
                          <p>{n.content}</p>
                          <div className="chm-note-meta">
                            <span>{n.author} · {formatShort(n.createdAt)}</span>
                            <button type="button" aria-label="Delete note" onClick={() => deleteNote(n._id)}>
                              <Icon name="x" size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                      {legacyNote ? (
                        <div className="chm-note-card">
                          <p>{legacyNote}</p>
                          <div className="chm-note-meta"><span>Earlier note</span></div>
                        </div>
                      ) : null}
                    </div>
                    <textarea
                      className="chm-note-area"
                      rows={2}
                      maxLength={5000}
                      placeholder="Add a private note..." aria-label="Add a private note"
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                    />
                    <button
                      type="button"
                      className="chm-gold block"
                      disabled={addNoteMutation.isPending || !noteDraft.trim()}
                      onClick={saveNote}
                    >
                      {addNoteMutation.isPending ? 'Saving…' : 'Save Note'}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </aside>
      </section>

      {toast && (
        <div className="chm-toast" role="status" aria-live="polite">
          <span className="chm-toast-dot" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}

export default AdminChats
