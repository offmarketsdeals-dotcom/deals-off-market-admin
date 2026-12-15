import { useEffect, useMemo, useState } from 'react'
import SendSmsModal from '../components/SendSmsModal'
import { openEmailApp } from '../utils/contact'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  useAdminUserDetails,
  useAdminUserChats,
  useAdminControlCenter,
  useDeleteAdminUser,
  useUpdateAdminUser,
  useUpdateAdminUserSubscription,
  useResetAdminUserPassword,
  useImpersonateAdminUser,
  adminQueryKeys,
} from '../hooks/useAdminQueries'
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
import { Select } from '../components/ui'
import config from '../api/config'
import { CreateBuyBoxModal } from './AdminBuyBoxes'
import { capitalizeWords } from '../utils/formatName'
import './AdminUserProfile.css'

const CENTER_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'properties', label: 'Properties' },
  { id: 'buyboxes', label: 'Buy Boxes' },
  { id: 'messages', label: 'Messages' },
  { id: 'offers', label: 'Offers' },
  { id: 'activity', label: 'Activity Log' },
]

// Inline equivalents of the lucide icons used by the design reference.
const ico = (children) => (size = 14) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
const L = {
  key: ico(<><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/></>),
  send: ico(<><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/></>),
  dots: ico(<><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></>),
  gem: ico(<><path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/></>),
  refresh: ico(<><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></>),
  ban: ico(<><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></>),
  hash: ico(<><path d="M4 9h16"/><path d="M4 15h16"/><path d="M10 3 8 21"/><path d="M16 3l-2 18"/></>),
  star: ico(<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>),
  phone: ico(<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.7.6 2.5a2 2 0 0 1-.5 2.1L8 9.4a16 16 0 0 0 6 6l1.1-1.1a2 2 0 0 1 2.1-.5c.8.3 1.6.5 2.5.6a2 2 0 0 1 1.7 2z"/>),
  checkCircle: ico(<><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></>),
  mail: ico(<><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/></>),
  calendar: ico(<><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></>),
  clock: ico(<><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></>),
  pencil: ico(<><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></>),
  whatsapp: ico(<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>),
  smartphone: ico(<><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></>),
  card: ico(<><rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/></>),
  sparkles: ico(<><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/></>),
  plusCircle: ico(<><circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/></>),
  facebook: ico(<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>),
  instagram: ico(<><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></>),
  linkedin: ico(<><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></>),
  globe: ico(<><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></>),
  arrowRight: ico(<><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></>),
  target: ico(<><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></>),
  building: ico(<><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/></>),
  message: ico(<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>),
  handCoins: ico(<><path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"/><path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"/><path d="m2 16 6 6"/><circle cx="16" cy="9" r="2.9"/><circle cx="6" cy="5" r="3"/></>),
  home: ico(<><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></>),
  note: ico(<><path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z"/><path d="M15 3v4a2 2 0 0 0 2 2h4"/></>),
  check: ico(<path d="M20 6 9 17l-5-5"/>),
  shield: ico(<><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></>),
  history: ico(<><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></>),
  x: ico(<><path d="M18 6 6 18"/><path d="m6 6 12 12"/></>),
  trash: ico(<><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></>),
  download: ico(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></>),
  plus: ico(<><path d="M5 12h14"/><path d="M12 5v14"/></>),
  ticket: ico(<><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></>),
}

const formatWalletCredits = (n) =>
  `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// Turns a raw User-Agent string into e.g. "Chrome on Windows".
const browserOf = (ua) => {
  if (!ua) return 'Not recorded yet'
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser'
  const o = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iOS/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : ''
  return o ? `${b} on ${o}` : b
}


// Readable rows for a saved Buy Box (instead of raw JSON).
const buyboxRows = (b) => {
  const usd = (n) => (n == null || n === '' ? null : '$' + Number(n).toLocaleString('en-US'))
  const num = (n) => (n == null || n === '' ? null : Number(n).toLocaleString('en-US'))
  const range = (lo, hi, fmt, suffix = '', any = 'Any') => {
    const l = fmt(lo), h = fmt(hi)
    if (l && h) return `${l} – ${h}${suffix}`
    if (l) return `${l}+${suffix}`
    if (h) return `Up to ${h}${suffix}`
    return any
  }
  const markets = (b.locations || [])
    .map((l) => [l?.address?.city, l?.address?.state].filter(Boolean).join(', ') || l?.address?.country)
    .filter(Boolean)
  const alerts = [
    b.notificationPrefs?.email ? 'Email' : null,
    b.notificationPrefs?.sms ? 'SMS' : null,
  ].filter(Boolean)
  const freq = { instant: 'Instant', daily: 'Daily digest', weekly: 'Weekly digest' }[b.notificationPrefs?.frequency] || null
  const when = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : null)
  const rows = [
    { label: 'Target markets', chips: markets, empty: 'Anywhere', wide: true },
    { label: 'ZIP codes', chips: b.zipCodes || [], empty: 'None', wide: true },
    { label: 'Price range', value: range(b.minPrice, b.maxPrice, usd, '', 'Any price'), muted: b.minPrice == null && b.maxPrice == null },
    { label: 'Property types', chips: b.propertyType || [], empty: 'Any type' },
    { label: 'Bedrooms', value: b.beds != null ? `${b.beds}+ beds` : 'Any', muted: b.beds == null },
    { label: 'Bathrooms', value: b.bath != null ? `${b.bath}+ baths` : 'Any', muted: b.bath == null },
    { label: 'Square feet', value: range(b.minSqFeet, b.maxSqFeet, num, ' sq ft'), muted: b.minSqFeet == null && b.maxSqFeet == null },
    { label: 'Year built', value: range(b.minYear, b.maxYear, (n) => (n == null || n === '' ? null : String(n))), muted: b.minYear == null && b.maxYear == null },
    { label: 'Occupancy', value: b.status && b.status !== 'Either' ? b.status : 'Vacant or occupied', muted: !b.status || b.status === 'Either' },
    { label: 'Deal alerts', value: alerts.length ? `${alerts.join(' + ')}${freq ? ` · ${freq}` : ''}` : 'Off', muted: !alerts.length },
  ]
  const upd = when(b.updatedAt)
  if (upd) rows.push({ label: 'Last updated', value: upd })
  return rows
}

const AdminUserProfile = () => {
  const { userId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { data, isLoading, error } = useAdminUserDetails(userId)
  const { data: chatsData } = useAdminUserChats(userId, 1, 20)
  const { data: ccData } = useAdminControlCenter()

  const tabFromUrl = searchParams.get('tab')
  const mappedTab = tabFromUrl === 'summary' ? 'overview'
    : tabFromUrl === 'marketplace' ? 'properties'
    : tabFromUrl === 'communication' ? 'messages'
    : tabFromUrl
  const [tab, setTab] = useState(CENTER_TABS.some((t) => t.id === mappedTab) ? mappedTab : 'overview')
  const [notes, setNotes] = useState('')
  const [metaTick, setMetaTick] = useState(0)
  const [toast, setToast] = useState('')
  const [modal, setModal] = useState(null)
  const [buyBoxOpen, setBuyBoxOpen] = useState(false)
  const [editDraft, setEditDraft] = useState({ name: '', email: '', phone: '', role: 'Buyer' })
  const [planDraft, setPlanDraft] = useState('Premium')
  const [creditDraft, setCreditDraft] = useState('100')
  const queryClient = useQueryClient()
  const deleteUserMutation = useDeleteAdminUser()
  const updateUserMutation = useUpdateAdminUser()
  const updateSubMutation = useUpdateAdminUserSubscription()
  const resetPasswordMutation = useResetAdminUserPassword()
  const impersonateMutation = useImpersonateAdminUser()
  const [resetResult, setResetResult] = useState(null)
  const [actionsOpen, setActionsOpen] = useState(false)

  useEffect(() => {
    if (mappedTab && CENTER_TABS.some((x) => x.id === mappedTab)) setTab(mappedTab)
  }, [mappedTab])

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
    if (rawUser) setNotes(rawUser.adminNotes || '')
  }, [rawUser?._id, rawUser?.adminNotes]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveAdminFields = (fields, okMsg) => {
    updateUserMutation.mutate(
      { userId: rawUser._id, ...fields },
      {
        onSuccess: () => showToast(okMsg),
        onError: (e) => showToast(e.message || 'Could not save'),
      }
    )
  }

  const patchMeta = (patch) => {
    if (!user) return
    setUserMeta(user._id, patch)
    setMetaTick((t) => t + 1)
  }

  const buyboxFields = buybox
    ? Object.entries(buybox).filter(([k]) => !['_id', 'user', '__v', 'createdAt', 'updatedAt'].includes(k))
    : []

  const activityItems = useMemo(() => {
    if (!user) return []
    return [
      { label: 'Account created', at: user.createdAt, detail: 'Registration completed', tone: 'green' },
      { label: 'Profile updated', at: user.updatedAt, detail: 'Last profile change', tone: 'blue' },
      user.buyBoxCompleted && { label: 'Buy Box completed', at: buybox?.updatedAt || user.updatedAt, detail: 'Buyer criteria saved', tone: 'purple' },
      ...properties.slice(0, 5).map((p) => ({
        label: 'Listing published',
        at: p.createdAt,
        detail: p.title || 'Untitled property',
        tone: 'orange',
      })),
      ...chats.slice(0, 4).map((c) => ({
        label: 'Message activity',
        at: c.updatedAt,
        detail: c.lastMessage?.text || c.lastMessage || 'Conversation updated',
        tone: 'teal',
      })),
    ].filter(Boolean).sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0))
  }, [user, properties, buybox, chats])


  const marketplaceGrid = [
    { label: 'Active Buy Boxes', value: buybox ? 1 : 0 },
    { label: 'Total Properties', value: stats.propertiesCount ?? properties.length },
    { label: 'Total Messages', value: stats.chatsCount ?? chats.length },
    { label: 'Offers Made', value: stats.offersCount ?? 0 },
  ]

  const tierBadge = `${user?.subscription || 'Free'} plan`

  const openEdit = () => {
    setEditDraft({
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      role: user?.role || 'Buyer',
    })
    setModal('edit')
  }

  const openUpgrade = () => {
    setPlanDraft(user?.subscription || 'Premium')
    setModal('upgrade')
  }

  const openSuspend = () => setModal('suspend')

  const openCredit = () => {
    setCreditDraft('100')
    setModal('credit')
  }

  /** Open admin inbox focused on messaging this user. */
  const openMessageUser = (chatId) => {
    if (!user?._id) return
    const params = new URLSearchParams({ user: String(user._id) })
    if (chatId) params.set('chat', String(chatId))
    navigate(`/admin/chats?${params.toString()}`)
  }

  const exportUserData = () => {
    if (!user) return
    const blob = new Blob([JSON.stringify({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        subscription: user.subscription,
        status: user.status,
        verified: user.verified,
        createdAt: user.createdAt,
        lastActive: user.lastActive,
        notes: user.notes,
        tags: user.tags,
        credits: user.credits,
      },
      stats,
      properties: properties.map((p) => ({
        _id: p._id,
        title: p.title,
        price: p.price,
        propertyStatus: p.propertyStatus,
        createdAt: p.createdAt,
      })),
      buybox,
      chats: chats.map((c) => ({
        _id: c._id,
        updatedAt: c.updatedAt,
        lastMessage: c.lastMessage?.text || c.lastMessage || null,
      })),
      exportedAt: new Date().toISOString(),
    }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `user-${String(user._id).slice(-8)}-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('User data exported')
  }

  const [smsTo, setSmsTo] = useState(null)
  const sendEmail = () => {
    if (!user?.email) return showToast('No email on file')
    openEmailApp(user.email)
  }
  const sendSms = () => {
    if (!user?.phone) return showToast('No phone on file')
    setSmsTo({ id: user._id, name: user.name, phone: user.phone })
  }

  const quickActions = [
    { id: 'edit', label: 'Edit User', icon: L.pencil(14), run: openEdit },
    {
      id: 'suspend',
      label: user?.status === 'suspended' ? 'Reactivate Account' : 'Deactivate User',
      icon: L.ban(14),
      run: openSuspend,
    },
    {
      id: 'properties',
      label: 'View Properties',
      icon: L.building(14),
      run: () => changeTab('properties'),
    },
    {
      id: 'login',
      label: 'Login as User',
      icon: L.key(14),
      run: () => {
        setResetResult(null)
        setModal('impersonate')
      },
    },
    { id: 'message', label: 'Message User', icon: L.message(14), run: () => openMessageUser() },
    {
      id: 'coupon',
      label: 'Give Promo Coupon',
      icon: L.ticket(14),
      tone: 'amber',
      run: () => setModal('coupon'),
    },
    { id: 'upgrade', label: 'Upgrade Plan', icon: L.gem(14), tone: 'purple', run: openUpgrade },
    {
      id: 'reset',
      label: 'Reset Password',
      icon: L.refresh(14),
      run: () => {
        setResetResult(null)
        setModal('reset')
      },
    },
    { id: 'credit', label: 'Add Credit', icon: L.plusCircle(14), tone: 'emerald', run: openCredit },
    {
      id: 'email',
      label: 'Send Email',
      icon: L.mail(14),
      run: sendEmail,
    },
    {
      id: 'sms',
      label: 'Send SMS',
      icon: L.smartphone(14),
      tone: 'amber',
      run: sendSms,
    },
    { id: 'export', label: 'Export Data', icon: L.download(14), run: exportUserData },
    { id: 'logs', label: 'View Logs', icon: L.history(14), run: () => changeTab('activity') },
    {
      id: 'suspend-menu',
      label: user?.status === 'suspended' ? 'Reactivate Account' : 'Deactivate User',
      icon: L.ban(14),
      danger: true,
      divider: true,
      run: openSuspend,
    },
    { id: 'delete', label: 'Delete User', icon: L.trash(14), danger: true, run: () => setModal('delete') },
  ]

  if (isLoading) {
    return (
      <div className="udp">
        <div className="udp-loading">Loading profile…</div>
      </div>
    )
  }

  if (error || !user) {
    return (
      <div className="udp">
        <button type="button" className="udp-crumb" onClick={() => navigate('/admin/users')}>← Back to users</button>
        <div className="udp-loading">{error?.message || 'User not found'}</div>
      </div>
    )
  }

  const propThumb = (p) => {
    const imgs = p.images || []
    if (!imgs.length) return null
    const img = imgs[p.mainPhotoIndex || 0] || imgs[0]
    const url = typeof img === 'string' ? img : img?.url
    if (!url) return null
    return url.startsWith('http') ? url : `${config.baseurl}/${url}`
  }

  const roleLabel = `${user.role || 'Buyer'} Account`
  const location = [user.city, user.country].filter(Boolean).join(', ')
    || (buybox?.locations?.[0] && [buybox.locations[0].city, buybox.locations[0].state].filter(Boolean).join(', '))
    || ''
  const socials = [
    { key: 'facebook', label: 'Facebook', className: 'fb', icon: L.facebook(14), href: user.facebook },
    { key: 'instagram', label: 'Instagram', className: 'ig', icon: L.instagram(14), href: user.instagram },
    { key: 'linkedin', label: 'LinkedIn', className: 'li', icon: L.linkedin(14), href: user.linkedin },
    { key: 'website', label: 'Website', className: 'web', icon: L.globe(14), href: user.website },
  ]
  const tabCount = (id) => {
    if (id === 'properties') return properties.length
    if (id === 'buyboxes') return buybox ? 1 : 0
    if (id === 'messages') return chats.length
    if (id === 'offers') return stats.offersCount ?? 0
    return null
  }
  const marketIcons = [L.target(16), L.building(16), L.message(16), L.handCoins(16)]
  const marketTones = ['blue', 'purple', 'rose', 'amber']
  const isSuspended = user.status === 'suspended'
  const emptyCard = (tone, icon, title, text) => (
    <section className="udp-card udp-tabcard udp-tab-empty">
      <div className={`udp-tab-ico ${tone}`}>{icon}</div>
      <h3>{title}</h3>
      <p>{text}</p>
    </section>
  )

  return (
    <div className="udp">
      {buyBoxOpen && user && (
        <CreateBuyBoxModal
          initialUser={{ _id: user._id, name: user.name, email: user.email }}
          onClose={() => setBuyBoxOpen(false)}
          onToast={showToast}
          onSaved={() => queryClient.invalidateQueries({ queryKey: adminQueryKeys.userDetails(userId) })}
        />
      )}
      <div className="udp-head">
        <div className="udp-head-main">
          <nav className="udp-crumbs" aria-label="Breadcrumb">
            <button type="button" onClick={() => navigate('/admin/users')}>User Details</button>
            <span>/</span>
            <span className="mono">User ID: {String(user._id).slice(-10).toUpperCase()}</span>
            <span>/</span>
            <strong>{user.name || 'User'}</strong>
          </nav>
          <div className="udp-title-row">
            <h1 className="udp-title">{user.name || 'User Details'}</h1>
            <span className={`udp-status-pill ${isSuspended ? 'off' : 'on'}`}>
              <i aria-hidden="true" />{isSuspended ? 'Suspended' : 'Active'}
            </span>
            <span className="udp-acct-pill">&#9733; {roleLabel}</span>
          </div>
        </div>

        <div className="udp-head-actions">
          <button type="button" className="udp-btn indigo" onClick={() => quickActions.find((x) => x.id === 'login').run()}>
            {L.key(14)} Login as User
          </button>
          <button type="button" className="udp-btn white" onClick={sendEmail} title={user.email ? 'Send Email' : 'No email on file'}>
            {L.mail(14)} Send Email
          </button>
          <button type="button" className="udp-btn amber-outline" onClick={sendSms} title={user.phone ? 'Send SMS' : 'No phone on file'}>
            {L.smartphone(14)} Send SMS
          </button>
          <button type="button" className="udp-btn white" onClick={() => openMessageUser()}>
            {L.send(14)} Send Message
          </button>
          <div className="udp-more">
            <button
              type="button"
              className="udp-btn white icon"
              title="More Admin Actions"
              aria-label="More Admin Actions"
              aria-haspopup="menu"
              aria-expanded={actionsOpen}
              onClick={() => setActionsOpen((o) => !o)}
            >
              {L.dots(16)}
            </button>
            {actionsOpen && (
              <>
                <div className="udp-more-scrim" onClick={() => setActionsOpen(false)} />
                <div className="udp-more-menu" role="menu">
                  {quickActions.filter((a) => a.icon).map((a) => (
                    <div key={a.id}>
                      {a.divider && <div className="udp-more-sep" />}
                      <button
                        type="button"
                        role="menuitem"
                        className={`${a.danger ? 'danger' : ''} ${a.tone || ''}`.trim()}
                        onClick={() => { setActionsOpen(false); a.run() }}
                      >
                        {a.icon}<span>{a.label}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="udp-tabs" role="tablist" aria-label="User sections">
        {CENTER_TABS.map((t) => {
          const count = tabCount(t.id)
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? 'active' : ''}
              onClick={() => changeTab(t.id)}
            >
              {t.label}
              {count != null && <span className="udp-count">{count}</span>}
            </button>
          )
        })}
      </div>

      {tab === 'overview' && (
        <div className="udp-grid">
          {/* LEFT: profile + plan */}
          <div className="udp-col udp-col-3">
            <section className="udp-card udp-profile">
              {user.imgUrl ? (
                <img className="udp-avatar" src={user.imgUrl} alt="" width={80} height={80} />
              ) : (
                <span className="udp-avatar fallback">{(user.name || '?').charAt(0).toUpperCase()}</span>
              )}
              <h2 className="udp-name">{user.name || 'Unnamed user'}</h2>
              <span className="udp-plan-pill">&#9733; {tierBadge}</span>

              <div className="udp-meta">
                <div><span className="k">{L.hash(14)} User ID</span><span className="v mono">{String(user._id).slice(-8).toUpperCase()}</span></div>
                <div><span className="k">{L.star(14)} Role</span><span className="v">{user.role || 'Buyer'}</span></div>
                <div><span className="k">{L.phone(14)} Phone</span><span className="v">{user.phone || '—'}</span></div>
                <div>
                  <span className="k">{L.mail(14)} Email</span>
                  <span className="v trunc" title={user.email}>
                    <span className="trunc-text">{user.email || '—'}</span>
                    {user.verified && <span className="ok" title="Verified Email">{L.checkCircle(14)}</span>}
                  </span>
                </div>
                <div><span className="k">{L.calendar(14)} Joined</span><span className="v">{formatDate(user.createdAt)}</span></div>
                <div>
                  <span className="k">{L.clock(14)} Last Login</span>
                  {user.lastLoginAt
                    ? <span className="v">{timeAgo(user.lastLoginAt)}</span>
                    : <span className="v soft">Not recorded yet</span>}
                </div>
              </div>

              <div className="udp-profile-actions">
                <button type="button" className="udp-btn rose" onClick={openSuspend}>
                  {L.ban(14)} {isSuspended ? 'Reactivate' : 'Deactivate'}
                </button>
                <button type="button" className="udp-btn gold" onClick={openEdit}>
                  {L.pencil(14)} Edit User
                </button>
              </div>

              <div className="udp-circles">
                <button type="button" className="green" title="Call User" aria-label="Call User" onClick={() => user.phone ? window.open(`tel:${user.phone}`) : showToast('No phone on file')}>{L.phone(16)}</button>
                <button type="button" className="green" title="WhatsApp" aria-label="WhatsApp" onClick={() => {
                  const digits = String(user.phone || '').replace(/\D/g, '')
                  if (!digits) return showToast('No phone on file')
                  window.open(`https://wa.me/${digits}`, '_blank', 'noopener,noreferrer')
                }}>{L.whatsapp(16)}</button>
                <button type="button" className="blue" title="Send Email" aria-label="Send Email" onClick={sendEmail}>{L.mail(16)}</button>
                <button type="button" className="amber" title="Send SMS" aria-label="Send SMS" onClick={sendSms}>{L.smartphone(16)}</button>
              </div>
            </section>

            <section className="udp-card udp-plan">
              <div>
                <div className="udp-card-head">
                  <h3>{L.card(16)} Plan &amp; Credits</h3>
                  <span className={`udp-standing ${isSuspended ? 'bad' : 'good'}`}>{isSuspended ? 'Suspended' : 'Good Standing'}</span>
                </div>
                <div className="udp-tiles">
                  <div className="tile">
                    <div className="lbl">Current Tier</div>
                    <div className="val">{tierLabel(tier)}</div>
                  </div>
                  <div className="tile green">
                    <div className="lbl">Wallet Credits</div>
                    <div className="val">{formatWalletCredits(user.credits)}</div>
                  </div>
                </div>
              </div>
              <div className="udp-plan-actions">
                <button type="button" className="udp-btn violet block" onClick={openUpgrade}>
                  {L.sparkles(14)} Upgrade Subscription
                </button>
                <div className="udp-plan-actions-split">
                  <button type="button" className="udp-btn amber" onClick={() => setModal('coupon')}>
                    {L.ticket(14)} Give Coupon
                  </button>
                  <button type="button" className="udp-btn emerald" onClick={openCredit}>
                    {L.plusCircle(14)} Add Credit
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* CENTER: contact, activity, properties */}
          <div className="udp-col udp-col-6">
            <section className="udp-card">
              <div className="udp-card-head">
                <h3>Contact &amp; Social Profiles</h3>
                <span className="udp-sub">Direct communication details</span>
              </div>
              <div className="udp-contact">
                <div className="udp-contact-info">
                  <div>
                    <div className="udp-eyebrow">Email Address</div>
                    <div className="udp-val row">
                      {user.email || '—'}
                      {user.verified && <span className="udp-verified">Verified</span>}
                    </div>
                  </div>
                  <div className="udp-contact-pair">
                    <div>
                      <div className="udp-eyebrow">Phone</div>
                      <div className="udp-val">{user.phone || '—'}</div>
                    </div>
                    <div>
                      <div className="udp-eyebrow">Address / Market</div>
                      <div className="udp-val soft">{location || '—'}</div>
                    </div>
                  </div>
                </div>
                <div className="udp-contact-social">
                  <div className="udp-eyebrow mb">Connected Social Links</div>
                  <div className="udp-socials">
                    {socials.map((s) => (
                      s.href ? (
                        <a key={s.key} href={s.href} target="_blank" rel="noreferrer" className={`udp-social ${s.className}`}>{s.icon} {s.label}</a>
                      ) : (
                        <button
                          key={s.key}
                          type="button"
                          className={`udp-social ${s.className} muted`}
                          onClick={() => showToast(`${user.name || 'This user'} hasn't added a ${s.label} link`)}
                        >
                          {s.icon} {s.label}
                        </button>
                      )
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="udp-card udp-bbcard">
              <div className="udp-bbcard-copy">
                <span className="udp-bbcard-ic">{L.target(22)}</span>
                <div>
                  <h3>Buy Box</h3>
                  <p>
                    {buybox
                      ? (buyboxRows(buybox).slice(0, 3).map((r) => (r.chips ? (r.chips.join(', ') || null) : r.value)).filter(Boolean).join(' · ') || 'Buy Box saved')
                      : 'No Buy Box yet. Add what this buyer is looking for so matching deals can be sent to them.'}
                  </p>
                </div>
              </div>
              <div className="udp-bbcard-actions">
                {buybox ? <button type="button" className="udp-btn white" onClick={() => changeTab('buyboxes')}>View</button> : null}
                <button type="button" className="udp-btn gold" onClick={() => setBuyBoxOpen(true)}>{L.plus(14)} {buybox ? 'Edit Buy Box' : 'Create Buy Box'}</button>
              </div>
            </section>

            <section className="udp-card">
              <div className="udp-card-head">
                <h3>Marketplace Activity</h3>
                <button type="button" className="udp-link" onClick={() => changeTab('activity')}>
                  View All Activity {L.arrowRight(14)}
                </button>
              </div>
              <div className="udp-market">
                {marketplaceGrid.map((m, i) => (
                  <div key={m.label} className={`udp-market-box ${marketTones[i]}`}>
                    <div className="ico">{marketIcons[i]}</div>
                    <div className="num">{typeof m.value === 'number' ? Number(m.value).toLocaleString() : m.value}</div>
                    <div className="lbl">{m.label}</div>
                  </div>
                ))}
              </div>
            </section>

            <section className="udp-card udp-grow">
              <div className="udp-card-head">
                <h3>Properties &amp; Saved Deals</h3>
                <button type="button" className="udp-link" onClick={() => changeTab('properties')}>
                  View all {L.arrowRight(14)}
                </button>
              </div>
              {properties.length === 0 ? (
                <div className="udp-empty-state">
                  <div className="udp-empty-ico">{L.home(20)}</div>
                  <div className="t">No properties associated yet</div>
                  <p>
                    This buyer hasn&apos;t listed or saved any Off-Market deals yet. You can manually match a deal or create a Buy Box for them.
                  </p>
                  <div className="udp-empty-actions">
                    <button
                      type="button"
                      className="udp-btn amber-outline"
                      onClick={() => setBuyBoxOpen(true)}
                    >
                      {L.plus(14)} {buybox ? 'Edit Buy Box' : 'Create Buy Box'}
                    </button>
                    <button type="button" className="udp-btn white" onClick={() => navigate('/admin/properties')}>
                      Send Off-Market Deal
                    </button>
                  </div>
                </div>
              ) : (
                <div className="udp-prop-row">
                  {properties.slice(0, 5).map((p) => (
                    <button key={p._id} type="button" className="udp-prop-card" onClick={() => navigate(`/admin/properties/${p._id}/insights`)}>
                      {propThumb(p) ? <img src={propThumb(p)} alt="" /> : <div className="udp-prop-ph">{L.home(20)}</div>}
                      <strong>{money(p.price)}</strong>
                      <span>{p.title || [p.location?.address?.city, p.location?.address?.state].filter(Boolean).join(', ') || 'Property'}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT: notes + security */}
          <div className="udp-col udp-col-3">
            <section className="udp-card udp-notes-card">
              <div className="udp-card-head">
                <h3 className="amber">{L.note(16)} Internal Notes</h3>
                <span className="udp-eyebrow sm">Team Only</span>
              </div>
              <textarea
                className="udp-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Write internal team note (e.g., VIP buyer, promised 1 free month)..."
                aria-label="Internal notes"
              />
              <div className="udp-tags">
                {TAG_OPTIONS.slice(0, 6).map((tag) => {
                  const on = (rawUser.adminTags || []).includes(tag)
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`udp-tag${on ? ' on' : ''}`}
                      aria-pressed={on}
                      onClick={() => {
                        const tags = new Set(rawUser.adminTags || [])
                        if (tags.has(tag)) tags.delete(tag)
                        else tags.add(tag)
                        saveAdminFields({ adminTags: [...tags] }, 'Tags saved')
                      }}
                    >
                      {tag}
                    </button>
                  )
                })}
              </div>
              <button
                type="button"
                className="udp-btn slate block"
                disabled={updateUserMutation.isPending}
                onClick={() => saveAdminFields({ adminNotes: notes }, 'Notes saved')}
              >
                {L.check(14)} Save notes
              </button>
            </section>

            <section className="udp-card udp-security udp-grow">
              <div>
                <div className="udp-card-head">
                  <h3 className="blue">{L.shield(16)} Security Information</h3>
                  {rawUser.lastLoginIp && <span className="udp-ip-chip">IP Tracked</span>}
                </div>
                <div className="udp-sec-rows">
                  <div className="r"><span className="k">Last Login</span><span className="v">{rawUser.lastLoginAt ? `${formatDate(rawUser.lastLoginAt, true)}` : 'Not recorded yet'}</span></div>
                  <div className="r"><span className="k">Last IP Address</span>{rawUser.lastLoginIp ? <span className="v ip">{rawUser.lastLoginIp}</span> : <span className="v soft">Not recorded yet</span>}</div>
                  <div className="r"><span className="k">Location</span><span className={`v${location ? '' : ' soft'}`}>{location || 'Not recorded yet'}</span></div>
                  <div className="r"><span className="k">Device &amp; Browser</span><span className={`v${rawUser.lastLoginUserAgent ? '' : ' soft'}`}>{browserOf(rawUser.lastLoginUserAgent)}</span></div>
                  <div className="r last"><span className="k">Plan Tier</span><span className="v strong">{tierLabel(tier)}</span></div>
                </div>
              </div>
              <div className="udp-sec-foot">
                <button type="button" className="udp-btn grey block" onClick={() => changeTab('activity')}>
                  {L.history(14)} View Full IP &amp; Login History
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'properties' && (
        properties.length === 0
          ? emptyCard('purple', L.building(24), 'Properties (0)', `${user.name || 'This user'} has not uploaded any Off-Market properties yet.`)
          : (
            <section className="udp-card udp-tabcard">
              <div className="udp-card-head bordered">
                <h3>Properties ({properties.length})</h3>
                <span className="udp-sub">Showing latest listings</span>
              </div>
              <div className="udp-rows">
                {properties.slice(0, 8).map((p) => (
                  <button key={p._id} type="button" className="udp-row" onClick={() => navigate(`/admin/properties/${p._id}/insights`)}>
                    {propThumb(p) ? <img className="udp-row-thumb" src={propThumb(p)} alt="" /> : <div className="udp-row-thumb ph" />}
                    <div className="udp-row-copy">
                      <strong>{p.title || 'Untitled'}</strong>
                      <span>{[p.location?.address?.city, p.location?.address?.state].filter(Boolean).join(', ') || 'Location TBD'}</span>
                    </div>
                    <span className={`udp-pstatus ${p.propertyStatus || 'draft'}`}>{p.propertyStatus || '—'}</span>
                    <b>{money(p.price)}</b>
                    <em>{(p.totalViews || 0).toLocaleString()} views</em>
                  </button>
                ))}
              </div>
            </section>
          )
      )}

      {tab === 'buyboxes' && (
        !buybox
          ? (
            <>
              {emptyCard('blue', L.target(24), 'Saved Buy Boxes (0)', 'This buyer has not saved a Buy Box yet. Create one for them, or it will appear here once they save one.')}
              <div className="udp-empty-actions" style={{ justifyContent: 'center', marginTop: 12 }}>
                <button type="button" className="udp-btn amber-outline" onClick={() => setBuyBoxOpen(true)}>{L.plus(14)} Create Buy Box</button>
              </div>
            </>
          )
          : (
            <section className="udp-card udp-tabcard">
              <div className="udp-card-head bordered">
                <h3>Saved Buy Boxes (1)</h3>
                <button type="button" className="udp-btn amber-outline" onClick={() => setBuyBoxOpen(true)}>{L.plus(14)} Edit Buy Box</button>
              </div>
              <div className="udp-bbgrid">
                {buyboxRows(buybox).map((r) => (
                  <div key={r.label} className={`udp-bbcell${r.wide ? ' wide' : ''}`}>
                    <span className="udp-bbk">{r.label}</span>
                    {r.chips
                      ? (r.chips.length
                        ? <span className="udp-bbchips">{r.chips.map((c) => <em key={c}>{c}</em>)}</span>
                        : <span className="udp-bbv muted">{r.empty || 'Not set'}</span>)
                      : <span className={`udp-bbv${r.muted ? ' muted' : ''}`}>{r.value}</span>}
                  </div>
                ))}
              </div>
            </section>
          )
      )}

      {tab === 'messages' && (
        chats.length === 0
          ? emptyCard('rose', L.message(24), 'Communication History (0)', 'No conversations recorded with this user yet.')
          : (
            <section className="udp-card udp-tabcard">
              <div className="udp-card-head bordered">
                <h3>Communication History ({chats.length})</h3>
                <button type="button" className="udp-btn white sm" onClick={() => openMessageUser()}>Open Chats</button>
              </div>
              <div className="udp-rows">
                {chats.slice(0, 8).map((c) => (
                  <button key={c._id || c.chatId} type="button" className="udp-row" onClick={() => openMessageUser(c._id || c.chatId)}>
                    <div className="udp-row-copy">
                      <strong>
                        {c.otherUser?.name || c.user?.name || c.participants?.map((p) => p.name).filter(Boolean).join(', ') || 'Conversation'}
                      </strong>
                      <span>{c.lastMessage?.text || c.lastMessage?.content || c.lastMessage || 'Open chat'}</span>
                    </div>
                    <em>{c.updatedAt ? timeAgo(c.updatedAt) : ''}</em>
                  </button>
                ))}
              </div>
            </section>
          )
      )}

      {tab === 'offers' && emptyCard(
        'amber',
        L.handCoins(24),
        `Submitted Offers (${stats.offersCount ?? 0})`,
        stats.offersCount
          ? `${stats.offersCount} offers are on record for ${user.name || 'this user'}.`
          : `Offers submitted by ${user.name || 'this user'} will appear here with status tracking.`
      )}

      {tab === 'activity' && (
        <section className="udp-card udp-tabcard">
          <div className="udp-card-head bordered">
            <h3>Security &amp; Activity Audit Log</h3>
            <span className="udp-sub">Showing latest events</span>
          </div>
          {activityItems.length === 0 ? (
            <div className="udp-log-empty">No activity yet</div>
          ) : (
            <div className="udp-log">
              {activityItems.slice(0, 10).map((a, i) => (
                <div key={`${a.label}-${i}`} className="udp-log-row">
                  <div className="l">
                    <span className={`dot ${a.tone}`} />
                    <span className="t">{a.label}</span>
                    {a.detail && <span className="d">{a.detail}</span>}
                  </div>
                  <span className="when">{a.at ? `${formatDate(a.at)} • ${timeAgo(a.at)}` : ''}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {modal && (
        <div className="udp-modal-backdrop" onClick={() => setModal(null)}>
          <div className="udp-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="udp-modal-x" aria-label="Close" onClick={() => setModal(null)}>{L.x(16)}</button>
            {modal === 'edit' && (
              <>
                <h3>Edit User</h3>
                <p>Update profile details for {user.name || user.email}. Changes are saved for admin views.</p>
                <label>Full name</label>
                <input
                  value={editDraft.name}
                  onChange={(e) => setEditDraft((d) => ({ ...d, name: capitalizeWords(e.target.value) }))}
                  placeholder="Full name"
                  autoFocus
                />
                <label>Email</label>
                <input
                  type="email"
                  value={editDraft.email}
                  onChange={(e) => setEditDraft((d) => ({ ...d, email: e.target.value }))}
                  placeholder="email@example.com"
                />
                <label>Phone</label>
                <input
                  value={editDraft.phone}
                  onChange={(e) => setEditDraft((d) => ({ ...d, phone: e.target.value }))}
                  placeholder="+1…"
                />
                <label>Role</label>
                <Select
                  value={editDraft.role}
                  onChange={(e) => setEditDraft((d) => ({ ...d, role: e.target.value }))}
                >
                  <option value="Buyer">Buyer</option>
                  <option value="Seller">Seller</option>
                  <option value="Investor">Investor</option>
                  <option value="Admin">Admin</option>
                </Select>
                <div className="udp-modal-foot">
                  <button type="button" className="udp-mbtn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="udp-mbtn gold"
                    disabled={updateUserMutation.isPending}
                    onClick={async () => {
                      const name = editDraft.name.trim()
                      const email = editDraft.email.trim()
                      if (!name) return showToast('Name is required')
                      if (!email) return showToast('Email is required')
                      try {
                        const res = await updateUserMutation.mutateAsync({
                          userId: user._id,
                          name,
                          email,
                          phone: editDraft.phone.trim(),
                        })
                        queryClient.setQueryData(adminQueryKeys.userDetails(user._id), (old) => {
                          if (!old?.data?.user) return old
                          return {
                            ...old,
                            data: {
                              ...old.data,
                              user: { ...old.data.user, ...(res?.data || {}), name, email, phone: editDraft.phone.trim() },
                            },
                          }
                        })
                        patchMeta({
                          profile: {
                            name,
                            email,
                            phone: editDraft.phone.trim(),
                            role: editDraft.role,
                          },
                        })
                        setModal(null)
                        showToast('User profile updated')
                      } catch (e) {
                        showToast(e?.message || 'Could not update profile')
                      }
                    }}
                  >
                    {updateUserMutation.isPending ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </>
            )}

            {modal === 'coupon' && (
              <>
                <h3>Give Promotional Coupon</h3>
                <p>
                  Issue a discount or promo code for <strong>{user.name || user.email}</strong>.
                  Coupons are not connected to billing yet — confirming will not grant access automatically.
                </p>
                <label>Coupon code</label>
                <input id="udp-coupon-code" placeholder="e.g. VIP1MONTH" defaultValue="" />
                <div className="udp-modal-foot">
                  <button type="button" className="udp-mbtn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="udp-mbtn gold"
                    onClick={() => {
                      const code = (document.getElementById('udp-coupon-code')?.value || '').trim().toUpperCase()
                      if (!code) return showToast('Enter a coupon code')
                      setModal(null)
                      showToast('Coupons are not connected to billing yet — nothing was granted.')
                    }}
                  >
                    Grant Coupon
                  </button>
                </div>
              </>
            )}

            {modal === 'upgrade' && (
              <>
                <h3>Upgrade / Change Plan</h3>
                <p>Set the subscription plan for {user.name || user.email}.</p>
                <label>New plan</label>
                <Select value={planDraft} onChange={(e) => setPlanDraft(e.target.value)}>
                  <option value="Free">Free</option>
                  <option value="Premium">Premium</option>
                  <option value="Pro">Pro</option>
                  <option value="VIP">VIP</option>
                </Select>
                <div className="udp-modal-foot">
                  <button type="button" className="udp-mbtn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="udp-mbtn gold"
                    disabled={updateSubMutation.isPending}
                    onClick={async () => {
                      try {
                        const tier =
                          planDraft === 'VIP' ? 'vip' : planDraft === 'Free' ? 'basic' : 'premium'
                        await updateSubMutation.mutateAsync({ userId: user._id, plan: planDraft })
                        queryClient.setQueryData(adminQueryKeys.controlCenter(), (old) => {
                          if (!old?.data) return old
                          return {
                            ...old,
                            data: {
                              ...old.data,
                              tierByUser: {
                                ...(old.data.tierByUser || {}),
                                [String(user._id)]: tier,
                              },
                            },
                          }
                        })
                        patchMeta({ subscription: undefined })
                        setModal(null)
                        showToast(`Plan updated → ${planDraft}`)
                      } catch (e) {
                        showToast(e?.message || 'Could not update plan')
                      }
                    }}
                  >
                    {updateSubMutation.isPending ? 'Saving…' : 'Confirm Plan'}
                  </button>
                </div>
              </>
            )}

            {modal === 'suspend' && (
              <>
                <h3>{user.status === 'suspended' ? 'Reactivate User' : 'Deactivate User'}</h3>
                <p>
                  {user.status === 'suspended'
                    ? `${user.name || 'This user'} will be marked active again in the admin panel.`
                    : `${user.name || 'This user'} will be marked suspended. They can be reactivated later.`}
                </p>
                <div className="udp-modal-foot">
                  <button type="button" className="udp-mbtn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className={`udp-mbtn ${user.status === 'suspended' ? 'gold' : 'rosebtn'}`}
                    disabled={updateUserMutation.isPending}
                    onClick={async () => {
                      const next = user.status === 'suspended' ? 'active' : 'suspended'
                      try {
                        await updateUserMutation.mutateAsync({
                          userId: user._id,
                          accountStatus: next,
                        })
                        patchMeta({ status: next === 'active' ? null : next })
                        setModal(null)
                        showToast(next === 'suspended' ? 'User deactivated' : 'User reactivated')
                      } catch (e) {
                        showToast(e?.message || 'Could not update status')
                      }
                    }}
                  >
                    {user.status === 'suspended' ? 'Reactivate' : 'Deactivate'}
                  </button>
                </div>
              </>
            )}

            {modal === 'credit' && (
              <>
                <h3>Add Credit</h3>
                <p>Current balance: {formatWalletCredits(user.credits)}</p>
                <label>Credits to add</label>
                <input
                  type="number"
                  min="1"
                  value={creditDraft}
                  onChange={(e) => setCreditDraft(e.target.value)}
                />
                <div className="udp-modal-foot">
                  <button type="button" className="udp-mbtn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="udp-mbtn gold"
                    onClick={() => {
                      const add = Math.max(0, parseInt(creditDraft, 10) || 0)
                      if (!add) return showToast('Enter a credit amount')
                      setModal(null)
                      showToast('Wallet credits are not connected to billing yet — nothing was granted.')
                    }}
                  >
                    Add Credits
                  </button>
                </div>
              </>
            )}

            {modal === 'reset' && (
              <>
                <h3>Reset Password</h3>
                {resetResult ? (
                  <>
                    <p>Temporary password for <strong>{user.email}</strong>:</p>
                    <p><code>{resetResult}</code></p>
                    <div className="udp-modal-foot">
                      <button
                        type="button"
                        className="udp-mbtn"
                        onClick={() => {
                          navigator.clipboard?.writeText(resetResult)
                          showToast('Password copied')
                        }}
                      >
                        Copy
                      </button>
                      <button type="button" className="udp-mbtn gold" onClick={() => { setModal(null); setResetResult(null) }}>Done</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p>Generate a temporary password for {user.email || 'this user'}?</p>
                    <div className="udp-modal-foot">
                      <button type="button" className="udp-mbtn" onClick={() => setModal(null)}>Cancel</button>
                      <button
                        type="button"
                        className="udp-mbtn gold"
                        disabled={resetPasswordMutation.isPending}
                        onClick={async () => {
                          try {
                            const res = await resetPasswordMutation.mutateAsync({ userId: user._id })
                            const temporaryPassword = res?.data?.temporaryPassword
                            if (!temporaryPassword) throw new Error('No password returned')
                            setResetResult(temporaryPassword)
                            showToast('Password reset')
                          } catch (e) {
                            showToast(e?.message || 'Could not reset password')
                          }
                        }}
                      >
                        {resetPasswordMutation.isPending ? 'Resetting…' : 'Reset Password'}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}

            {modal === 'impersonate' && (
              <>
                <h3>Login as User</h3>
                <p>
                  Open the live site as <strong>{user.name || user.email}</strong>?
                  A short-lived support session token will be created.
                </p>
                <div className="udp-modal-foot">
                  <button type="button" className="udp-mbtn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="udp-mbtn gold"
                    disabled={impersonateMutation.isPending}
                    onClick={async () => {
                      try {
                        const res = await impersonateMutation.mutateAsync(user._id)
                        const token = res?.data?.token
                        if (!token) throw new Error('No impersonation token returned')
                        const base = (config.weburl || 'https://deals-off-market-inky.vercel.app').replace(/\/+$/, '')
                        window.open(`${base}/?impersonate=${encodeURIComponent(token)}`, '_blank', 'noopener,noreferrer')
                        showToast(`Opened session for ${user.name || user.email}`)
                        setModal(null)
                      } catch (e) {
                        showToast(e?.message || 'Could not impersonate user')
                      }
                    }}
                  >
                    {impersonateMutation.isPending ? 'Starting…' : 'Continue'}
                  </button>
                </div>
              </>
            )}

            {modal === 'delete' && (
              <>
                <h3>Delete User</h3>
                <p>
                  Permanently delete <strong>{user.name || user.email}</strong>? This cannot be undone.
                </p>
                <div className="udp-modal-foot">
                  <button type="button" className="udp-mbtn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="udp-mbtn rosebtn"
                    disabled={deleteUserMutation.isPending}
                    onClick={async () => {
                      try {
                        await deleteUserMutation.mutateAsync(user._id)
                        setModal(null)
                        showToast('User deleted')
                        navigate('/admin/users')
                      } catch (err) {
                        showToast(err.message || 'Delete failed')
                      }
                    }}
                  >
                    {deleteUserMutation.isPending ? 'Deleting…' : 'Delete Forever'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <SendSmsModal user={smsTo} onClose={() => setSmsTo(null)} onToast={showToast} />
      {toast && <div className="udp-toast" role="status"><i aria-hidden="true" /><span>{toast}</span></div>}
    </div>
  )
}

export default AdminUserProfile
