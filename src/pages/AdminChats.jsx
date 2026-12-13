import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Line } from 'react-chartjs-2'
import '../components/Charts/chartSetup'
import {
  useAdminAllChats,
  useAdminChatsInfinite,
  useAdminChatMessages,
  useAdminUserDetails,
  useSendAdminChatMessage,
  useUpdateAdminUser,
} from '../hooks/useAdminQueries'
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

const CHAT_ROW_MENU = [
  { id: 'open', label: 'Open Chat' },
  { id: 'view', label: 'View Conversation' },
  { id: 'profile', label: 'View Buyer Profile' },
]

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
  star: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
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
  'chevron-right': <path d="m9 18 6-6-6-6" />,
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
  'more-vertical': (
    <>
      <circle cx="12" cy="12" r="1" />
      <circle cx="12" cy="5" r="1" />
      <circle cx="12" cy="19" r="1" />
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
}

const csvEscape = (v) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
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
    <span className="chm-av fallback" style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>
      {name.charAt(0).toUpperCase()}
    </span>
  )
}

const KPI_TONES = ['sky', 'emerald', 'amber', 'slate', 'violet', 'orange']

const AdminChats = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const sentinelRef = useRef(null)
  const streamRef = useRef(null)
  const [selected, setSelected] = useState(() => new Set())
  const [drawer, setDrawer] = useState(null)
  const [notes, setNotes] = useState({})
  const [noteDraft, setNoteDraft] = useState('')
  const [toast, setToast] = useState('')
  const [inboxScope, setInboxScope] = useState('all') // all | unread | vip (table)
  const [viewMode, setViewMode] = useState('dashboard') // dashboard | inbox
  const [listScope, setListScope] = useState('all') // all | unread | vip (thread list)
  const [inboxSearch, setInboxSearch] = useState('')
  const [replyDraft, setReplyDraft] = useState('')
  const [tags, setTags] = useState({})
  const [tagDraft, setTagDraft] = useState(null) // null = closed, string = adding
  const [menuId, setMenuId] = useState(null)
  const [spinning, setSpinning] = useState(false)
  const [chartRange, setChartRange] = useState(7) // 7 | 30 | 0 (all)
  const [advProperty, setAdvProperty] = useState('') // '' | 'yes' | 'no'
  const [advUnread, setAdvUnread] = useState('') // '' | 'unread' | 'read'
  const menuRef = useRef(null)
  const deepLinkHandled = useRef('')
  const deepLinkStarted = useRef('')

  // Summary cards / charts use the most recent 200 chats; the list below loads 40 at a time on scroll.
  const { data: chatsData, refetch: refetchAll } = useAdminAllChats(1, 200)
  const {
    data: listData,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch: refetchList,
  } = useAdminChatsInfinite(40)
  const { data: messagesData, isLoading: messagesLoading } = useAdminChatMessages(drawer?._id, 1, 100)
  const sendChatMutation = useSendAdminChatMessage()
  const updateUserMutation = useUpdateAdminUser()

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2800)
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

  // No per-chat status/source/category is recorded on the server, so only real flags are derived.
  const decorateChats = (rows) => {
    return (rows || []).map((c) => {
      const buyer = (c.participantDocs || []).find((p) => !p.isAdmin) || c.participantDocs?.[0]
      return {
        ...c,
        isUnread: c.lastMessage?.isRead === false,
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
    if (deepLinkStarted.current !== key) {
      deepLinkStarted.current = key
      setViewMode('inbox')
      if (userId) setInboxSearch(userId)
    }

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
    const unread = allChats.filter((c) => c.isUnread).length
    const withProperty = allChats.filter((c) => c.property).length
    const vip = allChats.filter((c) => c.isVip).length
    const messages = allChats.reduce((s, c) => s + (c.messageCount || 0), 0)
    return { total, unread, withProperty, vip, messages }
  }, [allChats, totalChatCount])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    return listChats.filter((c) => {
      if (inboxScope === 'unread' && !c.isUnread) return false
      if (inboxScope === 'vip' && !c.isVip) return false
      if (advProperty === 'yes' && !c.property) return false
      if (advProperty === 'no' && c.property) return false
      if (advUnread === 'unread' && !c.isUnread) return false
      if (advUnread === 'read' && c.isUnread) return false
      if (q) {
        const hay = (c.participantDocs || []).map((p) => `${p.name} ${p.email}`).join(' ').toLowerCase()
        if (!hay.includes(q) && !(c.property?.title || '').toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [listChats, search, inboxScope, advProperty, advUnread])

  const scopeCounts = useMemo(() => ({
    all: totalChatCount,
    unread: allChats.filter((c) => c.isUnread).length,
    vip: allChats.filter((c) => c.isVip).length,
  }), [allChats, totalChatCount])

  // Lazy-load the next 40 chats whenever the bottom marker scrolls into view.
  useEffect(() => {
    const node = sentinelRef.current
    if (!node || !hasNextPage || isFetchingNextPage) return undefined
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) fetchNextPage()
    }, { rootMargin: '400px' })
    io.observe(node)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, filtered.length, viewMode])

  const buyer = useMemo(() => {
    if (!drawer) return null
    return (drawer.participantDocs || []).find((p) => !p.isAdmin) || drawer.participantDocs?.[0] || null
  }, [drawer])

  const { data: buyerDetailsData } = useAdminUserDetails(buyer?._id)
  const buyerDetails = buyerDetailsData?.data
  const buyerStats = buyerDetails?.stats || {}
  const buyerBuybox = buyerDetails?.buybox
  const buyerPropsCount = buyerDetails?.properties?.length ?? buyerStats.propertiesCount ?? 0

  const messages = messagesData?.data || []

  const overviewLabels = useMemo(() => {
    const days = []
    const n = chartRange === 0 ? 14 : chartRange
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date()
      d.setHours(0, 0, 0, 0)
      d.setDate(d.getDate() - i)
      days.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
    }
    return days
  }, [chartRange])

  const overviewData = useMemo(() => {
    const dayKey = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const created = Object.fromEntries(overviewLabels.map((l) => [l, 0]))
    const touched = Object.fromEntries(overviewLabels.map((l) => [l, 0]))
    const cutoff = chartRange === 0 ? 0 : Date.now() - chartRange * 86400000
    allChats.forEach((c) => {
      if (c.createdAt) {
        const t = new Date(c.createdAt).getTime()
        if (t >= cutoff && dayKey(c.createdAt) in created) created[dayKey(c.createdAt)] += 1
      }
      if (c.updatedAt) {
        const t = new Date(c.updatedAt).getTime()
        if (t >= cutoff && dayKey(c.updatedAt) in touched) touched[dayKey(c.updatedAt)] += 1
      }
    })
    return {
      labels: overviewLabels,
      datasets: [
        {
          label: 'New chats',
          data: overviewLabels.map((l) => created[l]),
          borderColor: '#2563EB',
          backgroundColor: '#2563EB',
          pointBackgroundColor: '#2563EB',
          tension: 0,
          fill: false,
          borderWidth: 2.2,
          pointRadius: 3,
        },
        {
          label: 'Chats with activity',
          data: overviewLabels.map((l) => touched[l]),
          borderColor: '#10B981',
          backgroundColor: '#10B981',
          pointBackgroundColor: '#10B981',
          tension: 0,
          fill: false,
          borderWidth: 2.2,
          pointRadius: 3,
        },
      ],
    }
  }, [overviewLabels, allChats, chartRange])

  const sourceSplit = useMemo(() => {
    const withProp = allChats.filter((c) => c.property).length
    const general = Math.max(0, allChats.length - withProp)
    return { withProp, general, total: allChats.length }
  }, [allChats])

  const topProperties = useMemo(() => {
    const map = new Map()
    allChats.forEach((c) => {
      if (!c.property?._id) return
      const id = String(c.property._id)
      const cur = map.get(id) || { prop: c.property, count: 0, chat: c }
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
        text: `Chat with ${u?.name || 'a user'}`,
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

  const chatBuyer = (chat) =>
    (chat?.participantDocs || []).find((p) => !p.isAdmin) || chat?.participantDocs?.[0] || null

  const saveNote = async () => {
    if (!drawer) return
    if (!noteDraft.trim()) {
      showToast('Write a note first')
      return
    }
    const text = noteDraft.trim()
    const buyer = chatBuyer(drawer)
    if (buyer?._id) {
      try {
        const existing = buyer.adminNotes || ''
        const next = existing ? `${existing}\n\n[Chat ${new Date().toLocaleString()}] ${text}` : text
        await updateUserMutation.mutateAsync({ userId: buyer._id, adminNotes: next })
        setNotes((prev) => ({
          ...prev,
          [drawer._id]: [{ text, at: new Date().toISOString(), persisted: true }, ...(prev[drawer._id] || [])],
        }))
        setNoteDraft('')
        showToast('Note saved to buyer profile')
        return
      } catch (e) {
        showToast(e?.message || 'Could not save note')
        return
      }
    }
    setNotes((prev) => ({
      ...prev,
      [drawer._id]: [{ text, at: new Date().toISOString(), persisted: false }, ...(prev[drawer._id] || [])],
    }))
    setNoteDraft('')
    showToast('Note kept for this session only — no buyer linked')
  }

  const addTag = async () => {
    const t = (tagDraft || '').trim()
    if (!drawer || !t) { setTagDraft(null); return }
    const buyer = chatBuyer(drawer)
    if (buyer?._id) {
      try {
        const cur = buyer.adminTags || tags[drawer._id] || []
        const next = cur.includes(t) ? cur : [...cur, t]
        await updateUserMutation.mutateAsync({ userId: buyer._id, adminTags: next })
        setTags((prev) => ({ ...prev, [drawer._id]: next }))
        setTagDraft(null)
        showToast(`Tag saved on buyer: ${t}`)
        return
      } catch (e) {
        showToast(e?.message || 'Could not save tag')
        return
      }
    }
    setTags((prev) => {
      const cur = prev[drawer._id] || []
      return cur.includes(t) ? prev : { ...prev, [drawer._id]: [...cur, t] }
    })
    setTagDraft(null)
    showToast(`Tag kept for this session only: ${t}`)
  }

  const openChat = (chat) => {
    if (!chat) return
    setDrawer(chat)
    setViewMode('inbox')
    setReplyDraft('')
    setTagDraft(null)
  }

  const handleChatRowAction = (actionId, chat) => {
    setMenuId(null)
    switch (actionId) {
      case 'open':
      case 'view':
        openChat(chat)
        break
      case 'profile': {
        const u = (chat.participantDocs || []).find((p) => !p.isAdmin) || chat.participantDocs?.[0]
        if (u?._id) navigate(`/admin/users/${u._id}`)
        else showToast('No buyer profile on this chat')
        break
      }
      default:
        break
    }
  }

  const exportChatsCsv = (rows, label = 'chats') => {
    const list = rows || []
    if (!list.length) { showToast('Nothing to export'); return }
    const header = ['User', 'Email', 'Property', 'Last Message', 'Status', 'Category', 'Messages', 'Updated']
    const lines = list.map((c) => {
      const u = (c.participantDocs || []).find((p) => !p.isAdmin) || c.participantDocs?.[0]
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
    a.download = `user-${label}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
    showToast(`Exported ${list.length} conversation${list.length === 1 ? '' : 's'} to CSV`)
  }

  const backToOverview = () => {
    setViewMode('dashboard')
    setDrawer(null)
  }

  const openAllChats = () => {
    setSearch('')
    setInboxScope('all')
    setListScope('all')
    setInboxSearch('')
    if (allChats.length) {
      openChat(allChats[0])
      showToast(`Opened inbox — ${allChats.length} user chats`)
    } else {
      showToast('No chats to open')
    }
  }

  const focusSearch = () => {
    const el = document.getElementById('chm-adv-filters') || document.getElementById('chm-search-input') || document.getElementById('chm-thread-search')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      if (el.focus) el.focus()
    }
  }

  const clearAdvFilters = () => {
    setAdvProperty('')
    setAdvUnread('')
    setSearch('')
    setInboxScope('all')
    showToast('Filters reset')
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

  const orderedMessages = useMemo(() => [...messages].reverse(), [messages])

  // Keep the stream pinned to the newest message
  useEffect(() => {
    const el = streamRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [orderedMessages.length, drawer?._id, viewMode])

  const chatTags = drawer ? [
    ...(drawer.isVip ? ['VIP'] : []),
    ...(buyer?.subscription && buyer.subscription !== 'VIP' ? [buyer.subscription] : []),
    ...(tags[drawer._id] || []),
  ] : []

  const buyerLocation = useMemo(() => {
    if (!buyer) return '—'
    return [
      buyer.city || buyer.location?.city,
      buyer.state || buyer.location?.state,
      buyer.country,
    ].filter(Boolean).join(', ') || '—'
  }, [buyer])

  const buyerBadge = buyer?.subscription || (drawer?.isVip ? 'VIP' : '')

  const buyerMsgCount = messages.filter((m) => String(m.user) === String(buyer?._id)).length
  const adminMsgCount = messages.filter((m) => String(m.user) !== String(buyer?._id)).length

  const kpis = [
    { label: 'Total Chats', value: stats.total, sub: 'All logged conversations', icon: 'message-square' },
    { label: 'Unread Chats', value: stats.unread, sub: 'Awaiting a reply', icon: 'radio' },
    { label: 'Property Chats', value: stats.withProperty, sub: 'Linked to a listing', icon: 'home' },
    { label: 'VIP Threads', value: stats.vip, sub: 'VIP subscription buyers', icon: 'star' },
    { label: 'Response Time', value: '—', sub: 'Not tracked yet', icon: 'timer' },
    { label: 'Messages Sent', value: stats.messages, sub: 'Across loaded chats', icon: 'send' },
  ]

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 9 }, color: '#94A3B8' } },
      y: {
        beginAtZero: true,
        grid: { color: '#F1F5F9' },
        ticks: { font: { size: 9 }, color: '#94A3B8', precision: 0 },
      },
    },
  }

  const scopeTabs = (counts, current, set) => [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'unread', label: 'Unread', count: counts.unread },
    { id: 'vip', label: 'VIP', count: counts.vip },
  ].map((t) => (
    <button
      key={t.id}
      type="button"
      className={current === t.id ? 'active' : ''}
      onClick={() => set(t.id)}
    >
      {t.label} <em>{t.count}</em>
    </button>
  ))

  return (
    <div className="chm">
      {/* Breadcrumb, title, mode toggle, actions */}
      <div className="chm-head">
        <div>
          <nav className="chm-crumb">
            <button type="button" onClick={() => navigate('/admin')}>Dashboard</button>
            <span>/</span>
            <em>User Chats Management</em>
          </nav>
          <div className="chm-title-row">
            <h1>User Chats Management</h1>
            <div className="chm-mode">
              <button type="button" className={viewMode === 'dashboard' ? 'active' : ''} onClick={backToOverview}>
                Full Overview
              </button>
              <button
                type="button"
                className={viewMode === 'inbox' ? 'active' : ''}
                onClick={() => { if (viewMode !== 'inbox') setViewMode('inbox') }}
              >
                Active Chat Thread{buyer?.name ? ` (${buyer.name})` : ''}
              </button>
            </div>
          </div>
          <p>Monitor and manage all user conversations and inquiries.</p>
        </div>
        <div className="chm-head-actions">
          <label className="chm-daterange-select">
            <span className="sr-only">Chart date range</span>
            <select
              aria-label="Select date range"
              value={String(chartRange)}
              onChange={(e) => setChartRange(Number(e.target.value))}
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="0">All time (chart: 14 days)</option>
            </select>
          </label>
          <button type="button" className="chm-btn" onClick={refresh} aria-label="Refresh chats">
            <Icon name="rotate-cw" className={`chm-ico-slate ${spinning ? 'chm-spin' : ''}`} />
            Refresh
          </button>
          <button type="button" className="chm-btn" onClick={focusSearch}>
            <Icon name="list-filter" className="chm-ico-slate" />
            Filters
          </button>
          <button type="button" className="chm-btn" onClick={() => exportChatsCsv(filtered.length ? filtered : allChats, 'chats')}>
            <Icon name="download" className="chm-ico-slate" />
            Export
          </button>
          <button type="button" className="chm-btn" onClick={openAllChats}>
            <Icon name="messages-square" className="chm-ico-amber" />
            Open All User Chats
          </button>
        </div>
      </div>

      {/* KPI row */}
      <section aria-label="User Chats KPI Metrics" className="chm-kpis">
        {kpis.map((k, i) => (
          <div key={k.label} className={`chm-kpi t-${KPI_TONES[i]}`}>
            <div className="chm-kpi-top">
              <span className="chm-kpi-label">{k.label}</span>
              <span className="chm-kpi-ico"><Icon name={k.icon} /></span>
            </div>
            <div className="chm-kpi-value">{typeof k.value === 'number' ? k.value.toLocaleString() : k.value}</div>
            <div className="chm-kpi-sub">{k.sub}</div>
          </div>
        ))}
      </section>

      {viewMode === 'inbox' ? (
        <div className="chm-workspace">
          <div className="chm-card chm-switch">
            <div className="chm-switch-l">
              <button type="button" className="chm-back" onClick={backToOverview}>
                <Icon name="arrow-left" />
                Back
              </button>
              <div>
                <span className="chm-switch-title">Active Chat Conversation</span>
                <span className="chm-switch-sub">Manage and monitor user conversations</span>
              </div>
            </div>
            <button type="button" className="chm-amber-btn" onClick={backToOverview}>
              Switch to Full Overview Table
            </button>
          </div>

          <section aria-label="3-Column Active Chat Workspace" className="chm-cols">
            {/* Column 1: thread list */}
            <div className="chm-card chm-col-list">
              <div className="chm-list-head">
                <div className="chm-list-title">
                  <h3>User Chats</h3>
                  <button type="button" className="chm-back sm" onClick={backToOverview}>
                    <Icon name="arrow-left" size={12} /> Back
                  </button>
                </div>
                <div className="chm-field sm">
                  <Icon name="search" className="chm-field-ico" />
                  <input
                    id="chm-thread-search"
                    type="text"
                    placeholder="Search conversations..."
                    value={inboxSearch}
                    onChange={(e) => setInboxSearch(e.target.value)}
                  />
                </div>
                <div className="chm-pills sm">
                  {scopeTabs(listCounts, listScope, setListScope)}
                </div>
              </div>

              <ul className="chm-threads">
                {isLoading ? (
                  <li className="chm-empty">Loading conversations…</li>
                ) : inboxList.length === 0 ? (
                  <li className="chm-empty">No conversations found</li>
                ) : (
                  inboxList.map((chat) => {
                    const u = (chat.participantDocs || []).find((p) => !p.isAdmin) || chat.participantDocs?.[0]
                    return (
                      <li key={chat._id}>
                        <button
                          type="button"
                          className={`chm-thread ${drawer?._id === chat._id ? 'active' : ''} ${chat.isUnread ? 'unread' : ''}`}
                          onClick={() => openChat(chat)}
                        >
                          <div className="chm-thread-l">
                            <Avatar user={u} size={32} />
                            <div className="chm-thread-body">
                              <div className="chm-thread-name">
                                {u?.name || 'Unknown'}
                                {chat.isVip ? <span className="chm-vip-mini">VIP</span> : null}
                              </div>
                              <div className="chm-thread-last">{chat.lastMessage?.content || 'No messages yet'}</div>
                              {chat.property ? (
                                <div className="chm-thread-prop">Property: {propLabel(chat.property)}</div>
                              ) : null}
                            </div>
                          </div>
                          <span className="chm-thread-time">
                            {chat.isUnread ? <i className="chm-unread-dot" title="Unread" /> : null}
                            {timeAgo(chat.updatedAt)}
                          </span>
                        </button>
                      </li>
                    )
                  })
                )}
              </ul>
            </div>

            {/* Column 2: conversation */}
            <div className="chm-card chm-col-thread">
              {!drawer ? (
                <div className="chm-empty tall">Select a conversation to start messaging</div>
              ) : (
                <>
                  <div className="chm-thread-head">
                    <div className="chm-thread-user">
                      <Avatar user={buyer} size={40} />
                      <div className="chm-thread-user-txt">
                        <div className="chm-thread-user-row">
                          <h3>{buyer?.name || 'User'}</h3>
                          {buyerBadge ? <span className="chm-badge">{buyerBadge}</span> : null}
                        </div>
                        <div className="chm-thread-meta">
                          {[buyer?.email, buyer?.phone, buyerLocation !== '—' ? buyerLocation : null]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </div>
                      </div>
                    </div>
                    <div className="chm-thread-actions">
                      <button type="button" className="chm-soft-btn" onClick={() => buyer?.email && window.open(`mailto:${buyer.email}`)}>Email</button>
                      <button type="button" className="chm-soft-btn" onClick={() => buyer?.phone && window.open(`tel:${buyer.phone}`)}>Call</button>
                      <button type="button" className="chm-icon-btn" aria-label="More thread options" onClick={() => showToast('More thread actions')}>
                        <Icon name="more-horizontal" size={16} />
                      </button>
                    </div>
                  </div>

                  {drawer.property ? (
                    <div className="chm-prop-banner">
                      <div className="chm-prop-banner-l">
                        {propImage(drawer.property) ? (
                          <img src={propImage(drawer.property)} alt="" />
                        ) : (
                          <span className="ph"><Icon name="home" size={16} /></span>
                        )}
                        <div>
                          <div className="chm-prop-name">{propLabel(drawer.property)}</div>
                          <div className="chm-prop-price">${Number(drawer.property.price || 0).toLocaleString()}</div>
                        </div>
                      </div>
                      {drawer.property._id && (
                        <button
                          type="button"
                          className="chm-white-btn"
                          onClick={() => navigate(`/admin/properties/${drawer.property._id}/insights`)}
                        >
                          View Property
                        </button>
                      )}
                    </div>
                  ) : null}

                  <div className="chm-stream" ref={streamRef}>
                    {messagesLoading ? (
                      <div className="chm-empty">Loading messages…</div>
                    ) : orderedMessages.length === 0 ? (
                      <div className="chm-empty">No messages in this chat yet</div>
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
                    <input
                      type="text"
                      placeholder="Write a message in this thread..."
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
                      <Icon name="send" />
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Column 3: buyer inspector */}
            <aside className="chm-col-rail">
              {!drawer || !buyer ? (
                <div className="chm-card chm-empty">Select a chat to view buyer details</div>
              ) : (
                <>
                  <div className="chm-card chm-pad">
                    <div className="chm-rail-head">
                      <h3>Buyer Profile</h3>
                      <button type="button" className="chm-link" onClick={() => navigate(`/admin/users/${buyer._id}`)}>
                        View Full Profile
                      </button>
                    </div>
                    <div className="chm-profile-hero">
                      <Avatar user={buyer} size={48} />
                      <div className="chm-profile-name">{buyer.name || 'Buyer'}</div>
                      {buyerBadge ? <span className="chm-badge">{buyerBadge}</span> : null}
                    </div>
                    <dl className="chm-kv">
                      <div><dt>Joined</dt><dd>{buyer.createdAt ? formatShort(buyer.createdAt) : '—'}</dd></div>
                      <div><dt>Last Seen</dt><dd>{timeAgo(drawer.updatedAt)}</dd></div>
                      <div><dt>Phone</dt><dd>{buyer.phone || '—'}</dd></div>
                      <div><dt>Email</dt><dd className="trunc">{buyer.email || '—'}</dd></div>
                      <div><dt>Location</dt><dd>{buyerLocation}</dd></div>
                    </dl>
                  </div>

                  <div className="chm-card chm-pad">
                    <h3 className="chm-rail-title">Buyer Stats</h3>
                    <div className="chm-stat-grid">
                      <div>
                        <div className="chm-stat-label">Buy Boxes</div>
                        <div className="chm-stat-value">{buyerBuybox || buyer.buyBoxCompleted ? 1 : 0}</div>
                      </div>
                      <div>
                        <div className="chm-stat-label">Offers</div>
                        <div className="chm-stat-value">{buyerStats.offersCount ?? 0}</div>
                      </div>
                      <div>
                        <div className="chm-stat-label">Properties</div>
                        <div className="chm-stat-value">{buyerPropsCount}</div>
                      </div>
                      <div>
                        <div className="chm-stat-label">Saved</div>
                        <div className="chm-stat-value">{buyerStats.watchlistCount ?? buyerStats.savedCount ?? '—'}</div>
                      </div>
                      <div className="wide">
                        <div className="chm-stat-label">Messages</div>
                        <div className="chm-stat-value">{Math.max(messages.length, drawer.messageCount || 0, buyerStats.chatsCount || 0)}</div>
                      </div>
                    </div>
                  </div>

                  <div className="chm-card chm-pad">
                    <h3 className="chm-rail-title">Conversation Analytics</h3>
                    <div className="chm-stat-grid">
                      <div>
                        <div className="chm-stat-label">Total Messages</div>
                        <div className="chm-stat-value">{messages.length || drawer.messageCount || 0}</div>
                      </div>
                      <div>
                        <div className="chm-stat-label">Buyer Messages</div>
                        <div className="chm-stat-value">{buyerMsgCount || '—'}</div>
                      </div>
                      <div>
                        <div className="chm-stat-label">Your Messages</div>
                        <div className="chm-stat-value">{adminMsgCount || '—'}</div>
                      </div>
                      <div title="Response time is not tracked yet">
                        <div className="chm-stat-label">Avg. Response</div>
                        <div className="chm-stat-value sm">—</div>
                      </div>
                      <div className="wide">
                        <div className="chm-stat-label">First Contact</div>
                        <div className="chm-stat-value xs">{formatShort(drawer.createdAt || drawer.updatedAt)}</div>
                      </div>
                    </div>
                  </div>

                  <div className="chm-card chm-pad">
                    <h3 className="chm-rail-title">Conversation Tags</h3>
                    <div className="chm-tags">
                      {chatTags.map((t) => <span key={t} className="chm-tag">{t}</span>)}
                      {tagDraft === null ? (
                        <button type="button" className="chm-tag add" onClick={() => setTagDraft('')}>+ Add Tag</button>
                      ) : (
                        <input
                          className="chm-tag-input"
                          autoFocus
                          placeholder="Tag name"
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
                  </div>

                  <div className="chm-card chm-pad">
                    <h3 className="chm-rail-title">Internal Notes</h3>
                    <div className="chm-notes">
                      {(notes[drawer._id] || []).map((n, i) => (
                        <div key={i} className="chm-note-card">{n.text}<em>{timeAgo(n.at)}</em></div>
                      ))}
                    </div>
                    <textarea
                      className="chm-note-area"
                      rows={2}
                      placeholder="Add a private note..."
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                    />
                    <button type="button" className="chm-gold block" onClick={saveNote}>Save Note</button>
                  </div>

                  <div className="chm-card chm-pad">
                    <h3 className="chm-rail-title">Related Activity</h3>
                    <ul className="chm-activity">
                      {drawer.property && (
                        <li>
                          <span>Interested in {propLabel(drawer.property)}</span>
                          <em>{timeAgo(drawer.updatedAt)}</em>
                        </li>
                      )}
                      {orderedMessages.slice(-4).reverse().map((m, i) => (
                        <li key={m._id || i}>
                          <span>{String(m.user) === String(buyer._id) ? 'Buyer sent a message' : 'You replied'}</span>
                          <em>{formatShort(m.createdAt)}</em>
                        </li>
                      ))}
                      {messages.length === 0 && (
                        <li><span>Chat opened</span><em>{timeAgo(drawer.createdAt || drawer.updatedAt)}</em></li>
                      )}
                    </ul>
                  </div>
                </>
              )}
            </aside>
          </section>
        </div>
      ) : (
        <div className="chm-overview">
          {/* Analytics row */}
          <section aria-label="Chats Analytics and Top Properties" className="chm-viz">
            <div className="chm-card chm-chart">
              <div className="chm-card-head">
                <div>
                  <h2>Chats Overview</h2>
                  <p>Daily conversation activity</p>
                </div>
                <span className="chm-muted">{chartRange === 0 ? 'Last 14 days' : `Last ${chartRange} days`}</span>
              </div>
              <div className="chm-chart-body">
                <Line data={overviewData} options={chartOptions} />
              </div>
              <div className="chm-legend">
                <span><i className="sq blue" />New chats</span>
                <span><i className="sq green" />Chats with activity</span>
              </div>
            </div>

            <div className="chm-card chm-source">
              <div className="chm-card-head">
                <div>
                  <h2>Chats by Source</h2>
                  <p>How conversations are linked</p>
                </div>
              </div>
              <div className="chm-source-body">
                <div className="chm-donut" aria-label="Chats by source">
                  <svg viewBox="0 0 120 120" className="chm-donut-svg">
                    <circle cx="60" cy="60" r="42" fill="none" stroke="#E2E8F0" strokeWidth="14" />
                    {sourceSplit.total > 0 && (
                      <circle
                        cx="60"
                        cy="60"
                        r="42"
                        fill="none"
                        stroke="#2563EB"
                        strokeWidth="14"
                        strokeDasharray={`${(sourceSplit.general / sourceSplit.total) * 263.89} 263.89`}
                        strokeDashoffset="0"
                      />
                    )}
                    {sourceSplit.total > 0 && sourceSplit.withProp > 0 && (
                      <circle
                        cx="60"
                        cy="60"
                        r="42"
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="14"
                        strokeDasharray={`${(sourceSplit.withProp / sourceSplit.total) * 263.89} 263.89`}
                        strokeDashoffset={`${-(sourceSplit.general / sourceSplit.total) * 263.89}`}
                      />
                    )}
                  </svg>
                  <div className="chm-donut-center">
                    <strong>{sourceSplit.total}</strong>
                    <span>Total</span>
                  </div>
                </div>
                <ul className="chm-source-legend">
                  <li><span className="dot blue" />In-app / Website <em>{sourceSplit.general}</em></li>
                  <li><span className="dot green" />Property Listing <em>{sourceSplit.withProp}</em></li>
                </ul>
              </div>
              <div className="chm-card-foot muted">
                Primary channel
                <strong>
                  {sourceSplit.total === 0
                    ? '—'
                    : sourceSplit.withProp >= sourceSplit.general
                      ? `${Math.round((sourceSplit.withProp / sourceSplit.total) * 100)}% Property Listing`
                      : `${Math.round((sourceSplit.general / sourceSplit.total) * 100)}% Website / In-app`}
                </strong>
              </div>
            </div>

            <div className="chm-card chm-top-props">
              <div className="chm-card-head">
                <div>
                  <h2>Top Properties by Chats</h2>
                  <p>Most inquired listings</p>
                </div>
              </div>
              {topProperties.length === 0 ? (
                <div className="chm-empty">No property-linked chats yet</div>
              ) : (
                <>
                  <ul className="chm-top-list">
                    {topProperties.map(({ prop, count, chat }) => (
                      <li key={prop._id}>
                        <button type="button" onClick={() => openChat(chat)}>
                          <span className="chm-top-l">
                            {propImage(prop) ? (
                              <img src={propImage(prop)} alt="" className="chm-prop-thumb" />
                            ) : (
                              <span className="chm-prop-thumb ph"><Icon name="home" size={12} /></span>
                            )}
                            <span className="chm-top-txt">
                              <strong>{propLabel(prop)}</strong>
                              <em>{count} {count === 1 ? 'chat' : 'chats'}</em>
                            </span>
                          </span>
                          <Icon name="chevron-right" className="chm-chev" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="chm-card-foot amber">Click any row to open thread</div>
                </>
              )}
            </div>
          </section>

          {/* Table + right rail */}
          <section aria-label="All User Chats Table and Right Rail" className="chm-main">
            <div className="chm-card chm-table-panel" id="chm-chats-table">
              <div className="chm-table-head">
                <div className="chm-table-head-l">
                  <h2>All User Chats ({totalChatCount.toLocaleString()})</h2>
                  <div className="chm-pills">
                    {scopeTabs(scopeCounts, inboxScope, setInboxScope)}
                  </div>
                </div>
                <div className="chm-table-head-r">
                  <div className="chm-field">
                    <Icon name="search" className="chm-field-ico" />
                    <input
                      id="chm-search-input"
                      type="text"
                      placeholder="Search by name, email, property.."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <button type="button" className="chm-white-btn" onClick={openAllChats}>
                    Open All User Chats
                  </button>
                </div>
              </div>

              {selected.size > 0 && (
                <div className="chm-bulk">
                  <strong>{selected.size} selected</strong>
                  <button
                    type="button"
                    className="chm-soft-btn"
                    onClick={() => exportChatsCsv(filtered.filter((c) => selected.has(c._id)), 'selected')}
                  >
                    Export selected
                  </button>
                  <button type="button" className="chm-soft-btn" onClick={() => setSelected(new Set())}>Clear</button>
                </div>
              )}

              <div className="chm-table-wrap">
                {isLoading ? (
                  <div className="chm-empty">Loading chats…</div>
                ) : filtered.length === 0 ? (
                  <div className="chm-empty">No conversations found</div>
                ) : (
                  <table className="chm-table">
                    <thead>
                      <tr>
                        <th className="c-check">
                          <input
                            type="checkbox"
                            aria-label="Select all chats"
                            checked={filtered.length > 0 && filtered.every((c) => selected.has(c._id))}
                            onChange={(e) => setSelected(e.target.checked ? new Set(filtered.map((c) => c._id)) : new Set())}
                          />
                        </th>
                        <th className="c-user">User</th>
                        <th className="c-prop">Property</th>
                        <th className="c-msg">Last Message</th>
                        <th className="c-status">Status</th>
                        <th className="c-cat">Category</th>
                        <th className="c-num">Msgs</th>
                        <th className="c-date">Activity</th>
                        <th className="c-act" />
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((chat) => {
                        const p1 = (chat.participantDocs || []).find((p) => !p.isAdmin) || chat.participantDocs?.[0]
                        const thumb = propImage(chat.property)
                        return (
                          <tr
                            key={chat._id}
                            className={[selected.has(chat._id) ? 'is-selected' : '', drawer?._id === chat._id ? 'is-active' : ''].filter(Boolean).join(' ')}
                            onClick={() => openChat(chat)}
                          >
                            <td className="c-check" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                aria-label={`Select ${p1?.name || 'chat'}`}
                                checked={selected.has(chat._id)}
                                onChange={() => toggle(chat._id)}
                              />
                            </td>
                            <td className="c-user">
                              <div className="chm-user">
                                <Avatar user={p1} size={28} />
                                <div>
                                  <strong>{p1?.name || 'Unknown'}</strong>
                                  <span>{p1?.email || ''}</span>
                                </div>
                              </div>
                            </td>
                            <td className="c-prop">
                              {chat.property ? (
                                <div className="chm-prop">
                                  {thumb
                                    ? <img src={thumb} alt="" className="chm-prop-thumb sm" />
                                    : <span className="chm-prop-thumb sm ph"><Icon name="home" size={10} /></span>}
                                  <span>{propLabel(chat.property)}</span>
                                </div>
                              ) : <span className="chm-dash">—</span>}
                            </td>
                            <td className="c-msg"><span className="chm-trunc">{chat.lastMessage?.content || '—'}</span></td>
                            <td className="c-status">
                              <span className={`chm-pill-badge ${chat.isUnread ? 'unread' : 'read'}`}>
                                {chat.isUnread ? 'Unread' : 'Read'}
                              </span>
                            </td>
                            <td className="c-cat">
                              <span className={`chm-pill-badge ${chat.property ? 'property' : 'general'}`}>
                                {chat.property ? 'Property' : 'General'}
                              </span>
                            </td>
                            <td className="c-num"><strong>{chat.messageCount || 0}</strong></td>
                            <td className="c-date"><span className="chm-faint">{timeAgo(chat.updatedAt)}</span></td>
                            <td className="c-act" onClick={(e) => e.stopPropagation()}>
                              <div className="chm-actions-wrap" ref={menuId === chat._id ? menuRef : null}>
                                <button
                                  type="button"
                                  className="chm-icon-btn"
                                  aria-label="Actions"
                                  onClick={() => setMenuId(menuId === chat._id ? null : chat._id)}
                                >
                                  <Icon name="more-vertical" size={16} />
                                </button>
                                {menuId === chat._id && (
                                  <div className="chm-menu">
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
                {hasNextPage && !isFetchingNextPage ? (
                  <button type="button" className="chm-more" onClick={() => fetchNextPage()}>Load more</button>
                ) : filtered[0] ? (
                  <button type="button" className="chm-more" onClick={() => openChat(filtered[0])}>
                    Inspect {(filtered[0].participantDocs || []).find((p) => !p.isAdmin)?.name || 'latest'} thread →
                  </button>
                ) : null}
              </div>
            </div>

            <aside aria-label="Chats Sidebar Tools" className="chm-rail">
              <div className="chm-card chm-pad">
                <div className="chm-rail-head">
                  <h3 className="chm-rail-title">Live Activity Feed</h3>
                  <span className="chm-live-dot" />
                </div>
                {liveFeed.length === 0 ? (
                  <div className="chm-empty sm">No recent activity</div>
                ) : (
                  <ul className="chm-feed">
                    {liveFeed.map((f) => (
                      <li key={f.id}>
                        <button type="button" onClick={() => openChat(f.chat)}>
                          <span>{f.text}</span>
                          <em>{timeAgo(f.at)}</em>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="chm-card chm-pad" id="chm-adv-filters">
                <h3 className="chm-rail-title">Advanced Filters</h3>
                <div className="chm-adv">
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
                  <div className="chm-adv-actions">
                    <button type="button" className="chm-amber-btn" onClick={() => showToast('Filters applied to table')}>
                      Apply Filters
                    </button>
                    <button type="button" className="chm-soft-btn" onClick={clearAdvFilters}>
                      Clear
                    </button>
                  </div>
                </div>
              </div>

              <div className="chm-card chm-pad">
                <h3 className="chm-rail-title">Quick Actions</h3>
                <div className="chm-qa">
                  <button type="button" className="hl" onClick={openAllChats}>Open All User Chats</button>
                  <button type="button" className="hl" onClick={() => exportChatsCsv(filtered.length ? filtered : allChats, 'chats')}>
                    Export All Chats (CSV)
                  </button>
                  <button type="button" className="hl" onClick={refresh}>Sync Latest Activity</button>
                  <button type="button" className="hl" onClick={() => navigate('/admin/users')}>
                    Browse Buyers
                  </button>
                </div>
              </div>
            </aside>
          </section>
        </div>
      )}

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
