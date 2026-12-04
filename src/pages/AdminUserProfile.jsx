import { useEffect, useMemo, useState } from 'react'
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
import config from '../api/config'
import './AdminUsers.css'
import './AdminUserProfile.css'

const CENTER_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'properties', label: 'Properties' },
  { id: 'buyboxes', label: 'Buy Boxes' },
  { id: 'messages', label: 'Messages' },
  { id: 'offers', label: 'Offers' },
  { id: 'activity', label: 'Activity' },
]

const ICONS = {
  id: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h4M7 14h10"/></svg>
  ),
  email: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
  ),
  phone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.7.6 2.5a2 2 0 0 1-.5 2.1L8 9.4a16 16 0 0 0 6 6l1.1-1.1a2 2 0 0 1 2.1-.5c.8.3 1.6.5 2.5.6a2 2 0 0 1 1.7 2z"/></svg>
  ),
  globe: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>
  ),
  pin: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 21s7-5.3 7-11a7 7 0 1 0-14 0c0 5.7 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>
  ),
  clock: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
  ),
  ip: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h4"/></svg>
  ),
  calendar: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/></svg>
  ),
  device: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/></svg>
  ),
  card: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>
  ),
  star: (
    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.6 6.4 6.9.6-5.2 4.5 1.6 6.7L12 17.5 5.1 20.7l1.6-6.7L1.5 9.5l6.9-.6L12 2.5z"/></svg>
  ),
  edit: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>
  ),
  ban: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="m5 5 14 14"/></svg>
  ),
  login: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/></svg>
  ),
  coupon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 12a2 2 0 0 0 0-4V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2z"/><path d="M9 9h.01M15 15h.01M9 15l6-6"/></svg>
  ),
  upgrade: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 19V5M5 12l7-7 7 7"/></svg>
  ),
  credit: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>
  ),
  key: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="8" cy="15" r="4"/><path d="M12 15h9v-3M17 12v3"/></svg>
  ),
  chat: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
  ),
  trash: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
  ),
  export: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3v12M7 10l5 5 5-5M5 19h14"/></svg>
  ),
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
    if (user) setNotes(user.notes || '')
  }, [user?._id]) // eslint-disable-line react-hooks/exhaustive-deps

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

  const isVip = ['VIP', 'Pro', 'Premium'].includes(user?.subscription)
  const isOnline = user?.lastActive && (Date.now() - new Date(user.lastActive).getTime() < 15 * 60 * 1000)

  const kpiCards = [
    { tone: 'blue', label: 'Buy Boxes Submitted', value: stats.matches ?? (user?.buyBoxCompleted ? 1 : 0) },
    { tone: 'green', label: 'Active Properties', value: stats.propertiesCount ?? properties.length },
    { tone: 'purple', label: 'Total Messages', value: stats.chatsCount ?? chats.length },
    { tone: 'orange', label: 'Offers Submitted', value: stats.offersCount ?? 0 },
    { tone: 'gold', label: 'Sales Closed', value: stats.dealsClosed ?? 0 },
    { tone: 'pink', label: 'Total Revenue', value: money(user?.revenue || 0) },
  ]

  const marketplaceGrid = [
    { label: 'Active Buy Boxes', value: stats.matches ?? (user?.buyBoxCompleted ? 1 : 0) },
    { label: 'Total Properties', value: stats.propertiesCount ?? properties.length },
    { label: 'Total Messages', value: stats.chatsCount ?? chats.length },
    { label: 'Offers Made', value: stats.offersCount ?? 0 },
    { label: 'Avg. Response Time', value: '~2h' },
  ]

  const userHealthScore = Math.min(100, Math.max(12, Math.round(
    (user?.buyBoxCompleted ? 25 : 0)
    + Math.min(25, (stats.propertiesCount ?? properties.length) * 5)
    + Math.min(20, (stats.chatsCount ?? chats.length) * 2)
    + Math.min(15, (stats.offersCount ?? 0) * 5)
    + (user?.verified ? 15 : 0)
  )))

  const tierBadge = isVip
    ? (user?.subscription === 'VIP' ? 'Platinum Buyer' : `${user?.subscription} Buyer`)
    : (user?.role === 'Seller' ? 'Seller' : 'Standard Buyer')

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

  const quickActions = [
    { id: 'edit', label: 'Edit User', icon: ICONS.edit, run: openEdit },
    {
      id: 'suspend',
      label: user?.status === 'suspended' ? 'Reactivate User' : 'Deactivate User',
      icon: ICONS.ban,
      run: openSuspend,
    },
    { id: 'properties', label: 'View Properties', icon: ICONS.pin, run: () => changeTab('properties') },
    { id: 'upgrade', label: 'Upgrade Plan', icon: ICONS.upgrade, run: openUpgrade },
    { id: 'credit', label: 'Add Credit', icon: ICONS.credit, run: openCredit },
    {
      id: 'login',
      label: 'Login as User',
      icon: ICONS.login,
      run: () => {
        setResetResult(null)
        setModal('impersonate')
      },
    },
    {
      id: 'reset',
      label: 'Reset Password',
      icon: ICONS.key,
      run: () => {
        setResetResult(null)
        setModal('reset')
      },
    },
    {
      id: 'message',
      label: 'Message User',
      icon: ICONS.chat,
      run: () => openMessageUser(),
    },
    {
      id: 'email',
      label: 'Send Email',
      icon: ICONS.email,
      run: () => {
        if (!user.email) return showToast('No email on file')
        window.open(`mailto:${user.email}`)
      },
    },
    { id: 'export', label: 'Export Data', icon: ICONS.export, run: exportUserData },
    { id: 'logs', label: 'View Logs', icon: ICONS.clock, run: () => changeTab('activity') },
    { id: 'delete', label: 'Delete User', icon: ICONS.trash, danger: true, run: () => setModal('delete') },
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

  return (
    <div className="udp">
      <header className="udp-top">
        <div>
          <nav className="udp-breadcrumb">
            <button type="button" onClick={() => navigate('/admin/users')}>User Details</button>
            <span>/</span>
            <em>User ID: {String(user._id).slice(-10).toUpperCase()}</em>
            <span>/</span>
            <em>{user.name || 'User'}</em>
          </nav>
          <h1 className="udp-page-title">
            {user.name || 'User Details'}
            <span className={`udp-pill status-${user.status || 'active'}`}>
              {user.status === 'suspended' ? 'Suspended' : 'Active'}
            </span>
          </h1>
        </div>
      </header>

      <div className="udp-layout">
        {/* ── LEFT: Profile card ── */}
        <aside className="udp-left">
          <div className="udp-profile-card">
            <div className="udp-avatar-wrap">
              {user.imgUrl ? (
                <img className="udp-avatar" src={user.imgUrl} alt="" width={96} height={96} />
              ) : (
                <span className="udp-avatar fallback">{(user.name || '?').charAt(0).toUpperCase()}</span>
              )}
              <i className={`udp-online ${isOnline ? 'on' : 'off'}`} title={isOnline ? 'Online' : 'Offline'} />
            </div>

            <h2 className="udp-name">{user.name || 'Unnamed user'}</h2>
            <div className="udp-badges">
              <span className="udp-pill vip">{ICONS.star} {tierBadge}</span>
              <span className="udp-pill cr">CR: {userHealthScore}%</span>
            </div>

            <ul className="udp-meta">
              <li><span className="udp-meta-icon">{ICONS.id}</span><em>User ID</em><b>{String(user._id).slice(-8).toUpperCase()}</b></li>
              <li><span className="udp-meta-icon">{ICONS.star}</span><em>Role</em><b>{user.role || 'Buyer'}</b></li>
              <li>
                <span className="udp-meta-icon">{ICONS.phone}</span>
                <em>Phone</em>
                <b>{user.phone || '—'}</b>
                {user.phone && <span className="udp-mini-ok">✓</span>}
              </li>
              <li>
                <span className="udp-meta-icon">{ICONS.email}</span>
                <em>Email</em>
                <b className="udp-truncate" title={user.email}>{user.email || '—'}</b>
                {user.verified && <span className="udp-mini-ok">✓</span>}
              </li>
              <li><span className="udp-meta-icon">{ICONS.pin}</span><em>Location</em><b>{[user.city, user.country].filter(Boolean).join(', ') || '—'}</b></li>
              <li><span className="udp-meta-icon">{ICONS.clock}</span><em>Timezone</em><b>{user.timezone || '—'}</b></li>
              <li><span className="udp-meta-icon">{ICONS.calendar}</span><em>Joined</em><b>{formatDate(user.createdAt)}</b></li>
              <li><span className="udp-meta-icon">{ICONS.clock}</span><em>Last Active</em><b>{timeAgo(user.lastActive)}</b></li>
              <li>
                <span className="udp-meta-icon">{ICONS.card}</span>
                <em>Plan</em>
                <b>{user.subscription || 'Free'} Plan</b>
              </li>
              <li>
                <span className="udp-meta-icon">{ICONS.credit}</span>
                <em>Credits</em>
                <b>{Number(user.credits || 0).toLocaleString()}</b>
              </li>
            </ul>

            <div className="udp-primary-actions twin">
              <button type="button" className="udp-btn danger" onClick={openSuspend}>
                {ICONS.ban} {user.status === 'suspended' ? 'Reactivate' : 'Deactivate User'}
              </button>
              <button type="button" className="udp-btn gold" onClick={openEdit}>
                {ICONS.edit} Edit User
              </button>
            </div>

            <div className="udp-quick-contact circles">
              <button type="button" title="Call" onClick={() => user.phone ? window.open(`tel:${user.phone}`) : showToast('No phone on file')}>
                {ICONS.phone}
              </button>
              <button type="button" title="Message" onClick={() => openMessageUser()}>
                {ICONS.chat}
              </button>
              <button type="button" title="Messages" onClick={() => openMessageUser()}>
                {ICONS.email}
              </button>
              <button type="button" title="Schedule" onClick={() => showToast('Calendar coming soon')}>
                {ICONS.calendar}
              </button>
            </div>
          </div>
        </aside>

        {/* ── CENTER: Tabs + content ── */}
        <main className="udp-center">
          <div className="udp-tabs">
            {CENTER_TABS.map((t) => {
              let count = null
              if (t.id === 'properties') count = properties.length
              if (t.id === 'buyboxes') count = buybox ? 1 : 0
              if (t.id === 'messages') count = chats.length
              if (t.id === 'offers') count = stats.offersCount ?? 0
              return (
                <button
                  key={t.id}
                  type="button"
                  className={tab === t.id ? 'active' : ''}
                  onClick={() => changeTab(t.id)}
                >
                  {t.label}{count != null ? ` (${count})` : ''}
                </button>
              )
            })}
          </div>

          {tab === 'overview' && (
            <div className="udp-stack">
              <section className="udp-card">
                <h3>Contact Information</h3>
                <div className="udp-contact-grid">
                  <div><em>Email</em><b>{user.email || '—'}</b></div>
                  <div><em>Phone</em><b>{user.phone || '—'}</b></div>
                  <div><em>Alternate Phone</em><b>—</b></div>
                  <div><em>Address</em><b>{[user.city, user.country].filter(Boolean).join(', ') || '—'}</b></div>
                  <div><em>Language</em><b>English</b></div>
                  <div><em>Source</em><b>Website Signup</b></div>
                </div>
              </section>

              <section className="udp-card">
                <h3>Social Links</h3>
                <div className="udp-socials">
                  {user.facebook ? (
                    <a href={user.facebook} target="_blank" rel="noreferrer" className="udp-social fb">Facebook</a>
                  ) : <span className="udp-social fb muted">Facebook</span>}
                  {user.instagram ? (
                    <a href={user.instagram} target="_blank" rel="noreferrer" className="udp-social ig">Instagram</a>
                  ) : <span className="udp-social ig muted">Instagram</span>}
                  {user.linkedin ? (
                    <a href={user.linkedin} target="_blank" rel="noreferrer" className="udp-social li">LinkedIn</a>
                  ) : <span className="udp-social li muted">LinkedIn</span>}
                  {user.website ? (
                    <a href={user.website} target="_blank" rel="noreferrer" className="udp-social web">Website</a>
                  ) : <span className="udp-social web muted">Website</span>}
                </div>
              </section>

              <section className="udp-card">
                <div className="udp-card-head">
                  <h3>Marketplace Activity</h3>
                  <button type="button" className="udp-link" onClick={() => changeTab('activity')}>View All Activity →</button>
                </div>
                <div className="udp-market-grid">
                  {marketplaceGrid.map((m) => (
                    <div key={m.label} className="udp-market-cell">
                      <strong>{typeof m.value === 'number' ? Number(m.value).toLocaleString() : m.value}</strong>
                      <em>{m.label}</em>
                    </div>
                  ))}
                  <div className="udp-market-cell health">
                    <div className="udp-health-head">
                      <em>User Health</em>
                      <strong>{userHealthScore}%</strong>
                    </div>
                    <div className="udp-health-bar">
                      <i style={{ width: `${userHealthScore}%` }} />
                    </div>
                  </div>
                </div>
              </section>

              <section className="udp-card">
                <div className="udp-card-head">
                  <h3>Recent Properties Viewed</h3>
                  <button type="button" className="udp-link" onClick={() => changeTab('properties')}>View all →</button>
                </div>
                {properties.length === 0 ? (
                  <div className="udp-empty">No properties associated yet</div>
                ) : (
                  <div className="udp-prop-row">
                    {properties.slice(0, 5).map((p) => (
                      <button
                        key={p._id}
                        type="button"
                        className="udp-prop-card"
                        onClick={() => navigate(`/admin/properties/${p._id}/insights`)}
                      >
                        {propThumb(p) ? (
                          <img src={propThumb(p)} alt="" />
                        ) : (
                          <div className="udp-prop-ph" />
                        )}
                        <strong>{money(p.price)}</strong>
                        <span>{p.title || [p.location?.address?.city, p.location?.address?.state].filter(Boolean).join(', ') || 'Property'}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'properties' && (
            <div className="udp-stack">
              <section className="udp-card">
                <h3>Listings ({properties.length})</h3>
                {properties.length === 0 ? (
                  <div className="udp-empty">No listings yet</div>
                ) : (
                  <div className="udp-rows">
                    {properties.slice(0, 8).map((p) => (
                      <button
                        key={p._id}
                        type="button"
                        className="udp-row"
                        onClick={() => navigate(`/admin/properties/${p._id}/insights`)}
                      >
                        {propThumb(p) ? <img className="udp-row-thumb" src={propThumb(p)} alt="" /> : <div className="udp-row-thumb ph" />}
                        <div className="udp-row-copy">
                          <strong>{p.title || 'Untitled'}</strong>
                          <span>{[p.location?.address?.city, p.location?.address?.state].filter(Boolean).join(', ') || 'Location TBD'}</span>
                        </div>
                        <span className={`udp-status ${p.propertyStatus || 'draft'}`}>{p.propertyStatus || '—'}</span>
                        <b>{money(p.price)}</b>
                        <em>{(p.totalViews || 0).toLocaleString()} views</em>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'buyboxes' && (
            <div className="udp-stack">
              <section className="udp-card">
                <h3>Buy Box</h3>
                {!buybox ? (
                  <div className="udp-empty">No buy box on file</div>
                ) : (
                  <div className="udp-kv">
                    {buyboxFields.map(([key, val]) => (
                      <div key={key} className="udp-kv-row">
                        <span>{key}</span>
                        <b>{typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val ?? '—')}</b>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'messages' && (
            <div className="udp-stack">
              <section className="udp-card">
                <div className="udp-card-head">
                  <h3>Conversations ({chats.length})</h3>
                  <button type="button" className="udp-btn sm" onClick={() => openMessageUser()}>Open Chats</button>
                </div>
                {chats.length === 0 ? (
                  <div className="udp-empty">No conversations yet</div>
                ) : (
                  <div className="udp-rows">
                    {chats.slice(0, 8).map((c) => (
                      <button
                        key={c._id || c.chatId}
                        type="button"
                        className="udp-row"
                        onClick={() => openMessageUser(c._id || c.chatId)}
                      >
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
                )}
              </section>
            </div>
          )}

          {tab === 'offers' && (
            <div className="udp-stack">
              <section className="udp-card">
                <h3>Offers</h3>
                <div className="udp-empty">
                  {stats.offersCount ? `${stats.offersCount} offers on record — detail feed coming soon.` : 'No offers submitted yet'}
                </div>
              </section>
            </div>
          )}

          {tab === 'activity' && (
            <div className="udp-stack">
              <section className="udp-card">
                <h3>Activity Log</h3>
                {activityItems.length === 0 ? (
                  <div className="udp-empty">No activity yet</div>
                ) : (
                  <div className="udp-timeline">
                    {activityItems.slice(0, 10).map((a, i) => (
                      <div key={`${a.label}-${i}`} className={`udp-tl-item t-${a.tone}`}>
                        <i />
                        <div>
                          <strong>{a.label}</strong>
                          <span>{a.detail}</span>
                        </div>
                        <em>{timeAgo(a.at)}</em>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </main>

        {/* ── RIGHT: Insights ── */}
        <aside className="udp-right">
          <div className="udp-kpi-grid">
            {kpiCards.map((k) => (
              <div key={k.label} className={`udp-kpi t-${k.tone}`}>
                <em>{k.label}</em>
                <strong>{typeof k.value === 'number' ? k.value.toLocaleString() : k.value}</strong>
              </div>
            ))}
          </div>

          <section className="udp-card compact">
            <h3>Activity Timeline</h3>
            {activityItems.length === 0 ? (
              <div className="udp-empty sm">No recent activity</div>
            ) : (
              <div className="udp-timeline dense">
                {activityItems.slice(0, 5).map((a, i) => (
                  <div key={`r-${i}`} className={`udp-tl-item t-${a.tone}`}>
                    <i />
                    <div>
                      <strong>{a.label}</strong>
                      <span>{a.detail}</span>
                    </div>
                    <em>{timeAgo(a.at)}</em>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="udp-card compact">
            <h3>Internal Notes</h3>
            <textarea
              className="udp-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Internal notes…"
            />
            <div className="udp-tags">
              {TAG_OPTIONS.slice(0, 6).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`udp-tag${(user.tags || []).includes(tag) ? ' on' : ''}`}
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
            <button
              type="button"
              className="udp-btn solid sm"
              onClick={() => {
                patchMeta({ notes })
                showToast('Notes saved')
              }}
            >
              Add Note
            </button>
          </section>

          <section className="udp-card compact">
            <h3>Security Information</h3>
            <div className="udp-kv">
              <div className="udp-kv-row"><span>Last Login</span><b>{timeAgo(user.lastActive)}</b></div>
              <div className="udp-kv-row"><span>IP Address</span><b>{user.lastIp || '—'}</b></div>
              <div className="udp-kv-row"><span>Browser</span><b>{user.browser || '—'}</b></div>
              <div className="udp-kv-row"><span>2FA Status</span><b>{user.twoFactor ? 'Enabled' : 'Disabled'}</b></div>
              <div className="udp-kv-row"><span>Failed Logins</span><b>{user.failedLogins ?? 0}</b></div>
              <div className="udp-kv-row"><span>Plan Tier</span><b>{tierLabel(tier)}</b></div>
            </div>
          </section>
        </aside>

        {/* ── FAR RIGHT: Quick actions rail ── */}
        <aside className="udp-rail">
          <div className="udp-rail-card">
            <h3>Quick Actions</h3>
            <div className="udp-actions-list">
              {quickActions.map((a) => (
                <button key={a.id} type="button" className={a.danger ? 'danger' : ''} onClick={a.run}>
                  {a.icon}<span>{a.label}</span>
                </button>
              ))}
            </div>
          </div>

          {chats.length > 0 && (
            <div className="udp-rail-card">
              <h3>Recent Conversations</h3>
              <div className="udp-recent-chats">
                {chats.slice(0, 4).map((c) => {
                  const other = c.otherUser || c.user || (c.participants || [])[0]
                  return (
                    <button
                      key={c._id || c.chatId}
                      type="button"
                      onClick={() => openMessageUser(c._id || c.chatId)}
                    >
                      <span className="udp-mini-av">
                        {other?.imgUrl ? <img src={other.imgUrl} alt="" /> : (other?.name || '?').charAt(0)}
                      </span>
                      <span className="udp-recent-copy">
                        <strong>{other?.name || 'User'}</strong>
                        <em>{c.updatedAt ? timeAgo(c.updatedAt) : '—'}</em>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      {modal && (
        <div className="um-modal-backdrop" onClick={() => setModal(null)}>
          <div className="um-modal um-modal-success" onClick={(e) => e.stopPropagation()}>
            {modal === 'edit' && (
              <>
                <h3>Edit User</h3>
                <p>Update profile details for {user.name || user.email}. Changes are saved for admin views.</p>
                <label>Full name</label>
                <input
                  value={editDraft.name}
                  onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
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
                <select
                  value={editDraft.role}
                  onChange={(e) => setEditDraft((d) => ({ ...d, role: e.target.value }))}
                >
                  <option value="Buyer">Buyer</option>
                  <option value="Seller">Seller</option>
                  <option value="Investor">Investor</option>
                  <option value="Admin">Admin</option>
                </select>
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn primary"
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

            {modal === 'upgrade' && (
              <>
                <h3>Upgrade / Change Plan</h3>
                <p>Set the subscription plan for {user.name || user.email}.</p>
                <label>New plan</label>
                <select value={planDraft} onChange={(e) => setPlanDraft(e.target.value)}>
                  <option value="Free">Free</option>
                  <option value="Premium">Premium</option>
                  <option value="Pro">Pro</option>
                  <option value="VIP">VIP</option>
                </select>
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn primary"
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
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className={`um-btn ${user.status === 'suspended' ? 'primary' : 'danger'}`}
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
                <p>Current balance: {Number(user.credits || 0).toLocaleString()} credits</p>
                <label>Credits to add</label>
                <input
                  type="number"
                  min="1"
                  value={creditDraft}
                  onChange={(e) => setCreditDraft(e.target.value)}
                />
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn primary"
                    onClick={() => {
                      const add = Math.max(0, parseInt(creditDraft, 10) || 0)
                      if (!add) return showToast('Enter a credit amount')
                      patchMeta({ credits: Number(user.credits || 0) + add })
                      setModal(null)
                      showToast(`Added ${add.toLocaleString()} credits`)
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
                    <div className="um-modal-actions">
                      <button
                        type="button"
                        className="um-btn"
                        onClick={() => {
                          navigator.clipboard?.writeText(resetResult)
                          showToast('Password copied')
                        }}
                      >
                        Copy
                      </button>
                      <button type="button" className="um-btn primary" onClick={() => { setModal(null); setResetResult(null) }}>Done</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p>Generate a temporary password for {user.email || 'this user'}?</p>
                    <div className="um-modal-actions">
                      <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                      <button
                        type="button"
                        className="um-btn primary"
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
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn primary"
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
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn danger"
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

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminUserProfile
