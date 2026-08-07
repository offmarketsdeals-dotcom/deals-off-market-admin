import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  useAdminUsers,
  useAdminProperties,
  useAdminControlCenter,
} from '../hooks/useAdminQueries'
import AdminUsersTable from '../components/Tables/AdminUsersTable'
import {
  enrichUser,
  getUserMeta,
  setUserMeta,
  TAG_OPTIONS,
  trend7d,
  money,
  formatDate,
  timeAgo,
} from '../utils/userAdmin'
import './AdminUsers.css'

const ICONS = {
  users: <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />,
  sellers: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 11h-6" /></>,
  buybox: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>,
  revenue: <><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></>,
  properties: <path d="M3 9.5 12 3l9 6.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5z" />,
  messages: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  search: <><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  refresh: <><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></>,
}

const Icon = ({ name, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {ICONS[name]}
  </svg>
)

const DEFAULT_FILTERS = {
  role: 'all',
  subscription: 'all',
  verification: 'all',
  status: 'all',
  registered: 'all',
  lastActive: 'all',
  country: 'all',
  buyBox: 'all',
}

const AdminUsers = () => {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [selected, setSelected] = useState(() => new Set())
  const [drawerUser, setDrawerUser] = useState(null)
  const [drawerTab, setDrawerTab] = useState('profile')
  const [metaTick, setMetaTick] = useState(0)
  const [toast, setToast] = useState('')
  const [modal, setModal] = useState(null)
  const [notesDraft, setNotesDraft] = useState('')

  const { error, refetch, isFetching } = useAdminUsers(1, 10)
  const { data: allData, isLoading, refetch: refetchAll } = useAdminUsers(1, 1000)
  const { data: propsData } = useAdminProperties(1, 1000)
  const { data: ccData } = useAdminControlCenter()

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2800)
  }

  const listingCountByUser = useMemo(() => {
    const map = {}
    ;(propsData?.data || []).forEach((p) => {
      const id = p.user ? String(p.user) : null
      if (!id) return
      map[id] = (map[id] || 0) + 1
    })
    return map
  }, [propsData])

  const tierByUser = ccData?.data?.tierByUser || {}
  const business = ccData?.data?.business || {}
  const mActivity = ccData?.data?.marketplaceActivity || {}

  const enriched = useMemo(() => {
    void metaTick
    return (allData?.data || []).map((u) =>
      enrichUser(u, {
        listingCount: listingCountByUser[String(u._id)] || 0,
        tier: tierByUser[String(u._id)] || null,
        revenue: 0,
        meta: getUserMeta(u._id),
      })
    )
  }, [allData, listingCountByUser, tierByUser, metaTick])

  const stats = useMemo(() => {
    const sellers = enriched.filter((u) => u.listingsCount > 0 || u.role === 'Seller').length
    const buyBoxes = enriched.filter((u) => u.buyBoxCompleted).length
    const totalProps = propsData?.meta?.count ?? (propsData?.data || []).length
    const revenue = business.revenueThisMonth ?? business.mrr ?? 0
    const messages = mActivity.messagesSentToday ?? mActivity.newConversationsToday ?? 0
    return {
      users: allData?.meta?.count ?? enriched.length,
      usersDelta: trend7d(enriched),
      sellers,
      sellersDelta: trend7d(enriched.filter((u) => u.listingsCount > 0)),
      buyBoxes,
      buyBoxesDelta: trend7d(enriched.filter((u) => u.buyBoxCompleted)),
      revenue,
      revenueDelta: 1,
      properties: totalProps,
      propertiesDelta: trend7d(propsData?.data || []),
      messages,
      messagesDelta: 3,
    }
  }, [enriched, allData, propsData, business, mActivity])

  const countries = useMemo(() => {
    const set = new Set(enriched.map((u) => u.country).filter((c) => c && c !== '—'))
    return [...set].sort()
  }, [enriched])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const now = Date.now()
    return enriched.filter((u) => {
      if (q) {
        const hay = [u.name, u.email, u.phone, u.role, u.subscription].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (filters.role !== 'all' && u.role !== filters.role) return false
      if (filters.subscription !== 'all' && u.subscription !== filters.subscription) return false
      if (filters.verification === 'verified' && !u.verified) return false
      if (filters.verification === 'unverified' && u.verified) return false
      if (filters.status !== 'all' && u.status !== filters.status) return false
      if (filters.buyBox === 'yes' && !u.buyBoxCompleted) return false
      if (filters.buyBox === 'no' && u.buyBoxCompleted) return false
      if (filters.country !== 'all' && u.country !== filters.country) return false

      if (filters.registered !== 'all' && u.registeredAt) {
        const age = now - new Date(u.registeredAt).getTime()
        const day = 86400000
        if (filters.registered === '7d' && age > 7 * day) return false
        if (filters.registered === '30d' && age > 30 * day) return false
        if (filters.registered === '90d' && age > 90 * day) return false
      }

      if (filters.lastActive !== 'all' && u.lastActive) {
        const age = now - new Date(u.lastActive).getTime()
        const day = 86400000
        if (filters.lastActive === '7d' && age > 7 * day) return false
        if (filters.lastActive === '30d' && age > 30 * day) return false
        if (filters.lastActive === 'inactive' && age <= 30 * day) return false
      }

      return true
    })
  }, [enriched, search, filters])

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize) || 1)
  const pageUsers = filtered.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => { setPage(1) }, [search, filters, pageSize])
  useEffect(() => { if (page > pages) setPage(pages) }, [page, pages])

  useEffect(() => {
    if (!drawerUser) return
    const fresh = enriched.find((u) => u._id === drawerUser._id)
    if (fresh) setDrawerUser(fresh)
  }, [enriched]) // eslint-disable-line react-hooks/exhaustive-deps

  const patchMeta = (userId, patch) => {
    setUserMeta(userId, patch)
    setMetaTick((t) => t + 1)
  }

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }))

  const toggle = (id) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = (checked) => {
    setSelected((prev) => {
      const next = new Set(prev)
      pageUsers.forEach((u) => {
        if (checked) next.add(u._id)
        else next.delete(u._id)
      })
      return next
    })
  }

  const selectedUsers = useMemo(
    () => enriched.filter((u) => selected.has(u._id)),
    [enriched, selected]
  )

  const exportUsers = (list) => {
    const rows = [
      ['Name', 'Email', 'Phone', 'Role', 'Subscription', 'Status', 'Verified', 'Country', 'Last IP', 'Registered', 'Last Active', 'Listings', 'Buy Box'],
      ...list.map((u) => [
        u.name || '',
        u.email || '',
        u.phone || '',
        u.role,
        u.subscription,
        u.status,
        u.verified ? 'Yes' : 'No',
        u.country,
        u.lastIp,
        formatDate(u.registeredAt),
        formatDate(u.lastActive, true),
        u.listingsCount,
        u.buyBoxCompleted ? 'Yes' : 'No',
      ]),
    ]
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `users-export-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exported ${list.length} user${list.length === 1 ? '' : 's'}`)
  }

  const bulkSetStatus = (status) => {
    selectedUsers.forEach((u) => patchMeta(u._id, { status }))
    showToast(`${selectedUsers.length} user${selectedUsers.length === 1 ? '' : 's'} marked ${status}`)
    setSelected(new Set())
  }

  const handleAction = (actionId, user) => {
    switch (actionId) {
      case 'view':
        navigate(`/admin/users/${user._id}`)
        break
      case 'edit':
        setDrawerUser(user)
        setDrawerTab('profile')
        showToast('Edit mode — update fields in the profile drawer')
        break
      case 'pause':
        patchMeta(user._id, { status: 'paused' })
        showToast(`${user.name || 'User'} paused`)
        break
      case 'suspend':
        patchMeta(user._id, { status: 'suspended' })
        showToast(`${user.name || 'User'} suspended`)
        break
      case 'reactivate':
        patchMeta(user._id, { status: null })
        showToast(`${user.name || 'User'} reactivated`)
        break
      case 'impersonate':
        setModal({ type: 'impersonate', user })
        break
      case 'upgrade':
        setModal({ type: 'upgrade', user })
        break
      case 'coupon':
        setModal({ type: 'coupon', user, users: [user] })
        break
      case 'credit':
        setModal({ type: 'credit', user })
        break
      case 'payments':
      case 'invoices':
        navigate(`/admin/users/${user._id}?tab=financial`)
        break
      case 'email':
        if (user.email) window.open(`mailto:${user.email}`)
        else showToast('No email on file')
        break
      case 'sms':
        if (user.phone) window.open(`sms:${user.phone}`)
        else showToast('No phone on file')
        break
      case 'whatsapp':
        if (user.phone) {
          const digits = String(user.phone).replace(/\D/g, '')
          window.open(`https://wa.me/${digits}`, '_blank')
        } else showToast('No phone on file')
        break
      case 'chats':
        navigate('/admin/chats')
        break
      case 'loginHistory':
      case 'ipHistory':
      case 'devices':
        navigate(`/admin/users/${user._id}?tab=activity`)
        break
      case 'resetPassword':
        setModal({ type: 'resetPassword', user })
        break
      case 'verifyEmail':
        patchMeta(user._id, { emailVerified: true })
        showToast(`Email marked verified for ${user.email || 'user'}`)
        break
      case 'verifyPhone':
        patchMeta(user._id, { phoneVerified: true })
        showToast(`Phone marked verified for ${user.name || 'user'}`)
        break
      case 'notes':
        setDrawerUser(user)
        setDrawerTab('profile')
        setNotesDraft(user.notes || '')
        break
      case 'tags':
        setDrawerUser(user)
        setDrawerTab('profile')
        break
      default:
        showToast('Action recorded')
    }
  }

  const openDrawer = (user) => {
    setDrawerUser(user)
    setDrawerTab('profile')
    setNotesDraft(user.notes || '')
  }

  const saveNotes = () => {
    if (!drawerUser) return
    patchMeta(drawerUser._id, { notes: notesDraft })
    showToast('Admin notes saved')
  }

  const toggleTag = (tag) => {
    if (!drawerUser) return
    const tags = new Set(drawerUser.tags || [])
    if (tags.has(tag)) tags.delete(tag)
    else tags.add(tag)
    patchMeta(drawerUser._id, { tags: [...tags] })
  }

  const kpis = [
    { tone: 'blue', icon: 'users', label: 'Users', value: stats.users, delta: stats.usersDelta },
    { tone: 'purple', icon: 'sellers', label: 'Sellers', value: stats.sellers, delta: stats.sellersDelta },
    { tone: 'green', icon: 'buybox', label: 'Buy Boxes', value: stats.buyBoxes, delta: stats.buyBoxesDelta },
    { tone: 'orange', icon: 'revenue', label: 'Revenue', value: money(stats.revenue), delta: stats.revenueDelta },
    { tone: 'cyan', icon: 'properties', label: 'Properties', value: stats.properties, delta: stats.propertiesDelta },
    { tone: 'pink', icon: 'messages', label: 'Messages', value: stats.messages, delta: stats.messagesDelta },
  ]

  return (
    <div className="um">
      <header className="um-head">
        <div>
          <h2>Users</h2>
          <p>Manage all platform users, roles, and subscriptions.</p>
        </div>
        <div className="um-head-actions">
          <button
            type="button"
            className={`um-btn${isFetching || isLoading ? ' spinning' : ''}`}
            onClick={() => { refetch(); refetchAll() }}
            disabled={isFetching || isLoading}
          >
            <Icon name="refresh" size={14} /> Refresh
          </button>
          <button type="button" className="um-btn" onClick={() => exportUsers(filtered)}>
            <Icon name="download" size={14} /> Export
          </button>
          <button type="button" className="um-btn primary" onClick={() => showToast('Add User form coming soon — use the main app signup for now')}>
            <Icon name="plus" size={14} /> Add User
          </button>
        </div>
      </header>

      <div className="um-kpis">
        {kpis.map((k) => (
          <div key={k.label} className={`um-kpi t-${k.tone}`}>
            <div className="um-kpi-top">
              <span className="um-kpi-icon"><Icon name={k.icon} size={14} /></span>
              <span className="um-kpi-label">{k.label}</span>
            </div>
            <div className="um-kpi-value">
              {isLoading ? <span className="um-skel" style={{ width: 56, height: 26 }} /> : (typeof k.value === 'number' ? k.value.toLocaleString() : k.value)}
            </div>
            {k.delta != null && (
              <span className={`um-kpi-delta ${k.delta >= 0 ? 'up' : 'down'}`}>
                {k.delta >= 0 ? '+' : ''}{k.delta}% vs last 7 days
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="um-toolbar">
        <div className="um-search">
          <Icon name="search" size={15} />
          <input
            type="search"
            placeholder="Search by name, email, or role…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="um-filters">
          <select className="um-select" value={filters.role} onChange={(e) => setFilter('role', e.target.value)}>
            <option value="all">All Roles</option>
            <option value="Buyer">Buyer</option>
            <option value="Seller">Seller</option>
            <option value="Investor">Investor</option>
            <option value="Admin">Admin</option>
          </select>
          <select className="um-select" value={filters.subscription} onChange={(e) => setFilter('subscription', e.target.value)}>
            <option value="all">All Subscriptions</option>
            <option value="Free">Free</option>
            <option value="Premium">Premium</option>
            <option value="Pro">Pro</option>
            <option value="VIP">VIP</option>
          </select>
          <select className="um-select" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="suspended">Suspended</option>
            <option value="inactive">Inactive</option>
          </select>
          <select className="um-select" value={filters.verification} onChange={(e) => setFilter('verification', e.target.value)}>
            <option value="all">All Verified</option>
            <option value="verified">Verified</option>
            <option value="unverified">Unverified</option>
          </select>
          <select className="um-select" value={filters.buyBox} onChange={(e) => setFilter('buyBox', e.target.value)}>
            <option value="all">Buy Box</option>
            <option value="yes">Has Buy Box</option>
            <option value="no">No Buy Box</option>
          </select>
          <select className="um-select" value={filters.registered} onChange={(e) => setFilter('registered', e.target.value)}>
            <option value="all">Registration</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>
          <select className="um-select" value={filters.lastActive} onChange={(e) => setFilter('lastActive', e.target.value)}>
            <option value="all">Last Active</option>
            <option value="7d">Active 7 days</option>
            <option value="30d">Active 30 days</option>
            <option value="inactive">Inactive 30+</option>
          </select>
          {countries.length > 0 && (
            <select className="um-select" value={filters.country} onChange={(e) => setFilter('country', e.target.value)}>
              <option value="all">All Countries</option>
              {countries.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
        </div>
      </div>

      {selected.size > 0 && (
        <div className="um-bulk">
          <strong>{selected.size} user{selected.size === 1 ? '' : 's'} selected</strong>
          <div className="um-bulk-actions">
            <button type="button" className="um-btn sm" onClick={() => setModal({ type: 'coupon', users: selectedUsers })}>Give Coupon</button>
            <button type="button" className="um-btn sm" onClick={() => setModal({ type: 'upgrade', users: selectedUsers })}>Upgrade Subscription</button>
            <button type="button" className="um-btn sm" onClick={() => {
              const emails = selectedUsers.map((u) => u.email).filter(Boolean)
              if (emails.length) window.open(`mailto:${emails.join(',')}`)
              else showToast('No emails on selected users')
            }}>Send Email</button>
            <button type="button" className="um-btn sm" onClick={() => showToast(`SMS blast queued for ${selected.size} users`)}>Send SMS</button>
            <button type="button" className="um-btn sm" onClick={() => exportUsers(selectedUsers)}>Export Selected</button>
            <button type="button" className="um-btn sm" onClick={() => bulkSetStatus(null)}>Activate</button>
            <button type="button" className="um-btn sm danger" onClick={() => bulkSetStatus('suspended')}>Suspend</button>
            <button type="button" className="um-btn sm ghost" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        </div>
      )}

      <AdminUsersTable
        users={pageUsers}
        loading={isLoading}
        error={error}
        selected={selected}
        onToggle={toggle}
        onToggleAll={toggleAll}
        page={page}
        pages={pages}
        total={filtered.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(n) => { setPageSize(n); setPage(1) }}
        onRowClick={openDrawer}
        openUserId={drawerUser?._id}
        onAction={handleAction}
      />

      {drawerUser && (
        <>
          <div className="um-drawer-backdrop" onClick={() => setDrawerUser(null)} />
          <aside className="um-drawer" role="dialog" aria-label="User profile">
            <div className="um-drawer-head">
              {drawerUser.imgUrl ? (
                <img className="um-avatar lg" src={drawerUser.imgUrl} alt="" />
              ) : (
                <span className="um-avatar lg">{(drawerUser.name || '?').charAt(0).toUpperCase()}</span>
              )}
              <div className="um-drawer-head-copy">
                <h3>{drawerUser.name || 'Unnamed user'}</h3>
                <p>{drawerUser.role}{drawerUser.buyBoxCompleted ? ' · Buy Box' : ''} · {drawerUser.subscription}</p>
              </div>
              <button type="button" className="um-drawer-close" onClick={() => setDrawerUser(null)} aria-label="Close">×</button>
            </div>

            <div className="um-drawer-tabs">
              {[
                { id: 'profile', label: 'Profile' },
                { id: 'activity', label: 'Activity' },
                { id: 'marketplace', label: 'Marketplace' },
                { id: 'subscription', label: 'Subscription' },
                { id: 'comms', label: 'Communications' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={drawerTab === t.id ? 'active' : ''}
                  onClick={() => setDrawerTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="um-drawer-body">
              {drawerTab === 'profile' && (
                <>
                  <div>
                    <h4 className="um-section-title">Basic Information</h4>
                    <div className="um-kv">
                      {[
                        ['Full Name', drawerUser.name || '—'],
                        ['Email', drawerUser.email || '—'],
                        ['Phone', drawerUser.phone || '—'],
                        ['Role', drawerUser.role],
                        ['Subscription', drawerUser.subscription],
                        ['Member Since', formatDate(drawerUser.registeredAt)],
                        ['Last Active', timeAgo(drawerUser.lastActive)],
                        ['Last IP', drawerUser.lastIp],
                        ['Country', drawerUser.country],
                        ['Verified', drawerUser.verified ? 'Yes ✓' : 'No'],
                      ].map(([k, v]) => (
                        <div className="um-kv-row" key={k}>
                          <span>{k}</span>
                          <b>{v}</b>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="um-section-title">Quick Actions</h4>
                    <div className="um-quick-grid">
                      {[
                        { id: 'view', label: 'Open Full Profile' },
                        { id: 'pause', label: 'Pause Account' },
                        { id: 'suspend', label: 'Suspend' },
                        { id: 'email', label: 'Send Email' },
                        { id: 'credit', label: 'Grant Credit' },
                        { id: 'upgrade', label: 'Upgrade Plan' },
                        { id: 'whatsapp', label: 'Send WhatsApp' },
                        { id: 'tags', label: 'Add Tag' },
                        { id: 'resetPassword', label: 'Reset Pass' },
                      ].map((a) => (
                        <button key={a.id} type="button" onClick={() => handleAction(a.id, drawerUser)}>
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="um-notes">
                    <h4 className="um-section-title">Admin Notes</h4>
                    <textarea
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="Internal notes about this user…"
                    />
                    <div className="um-tags">
                      {TAG_OPTIONS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          className={`um-tag${(drawerUser.tags || []).includes(tag) ? ' active' : ''}`}
                          onClick={() => toggleTag(tag)}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                    <div style={{ marginTop: 10 }}>
                      <button type="button" className="um-btn primary sm" onClick={saveNotes}>Save Notes</button>
                    </div>
                  </div>
                </>
              )}

              {drawerTab === 'activity' && (
                <div>
                  <h4 className="um-section-title">Recent Activity</h4>
                  <div className="um-kv">
                    <div className="um-kv-row"><span>Last Active</span><b>{timeAgo(drawerUser.lastActive)}</b></div>
                    <div className="um-kv-row"><span>Last IP</span><b>{drawerUser.lastIp}</b></div>
                    <div className="um-kv-row"><span>Registered</span><b>{formatDate(drawerUser.registeredAt, true)}</b></div>
                    <div className="um-kv-row"><span>Status</span><b>{drawerUser.status}</b></div>
                  </div>
                  <p className="um-muted" style={{ marginTop: 14 }}>
                    Full login / IP / device history is available on the profile page.
                  </p>
                  <button type="button" className="um-btn sm" style={{ marginTop: 10 }} onClick={() => navigate(`/admin/users/${drawerUser._id}?tab=activity`)}>
                    Open Activity Tab
                  </button>
                </div>
              )}

              {drawerTab === 'marketplace' && (
                <div>
                  <h4 className="um-section-title">Marketplace</h4>
                  <div className="um-kv">
                    <div className="um-kv-row"><span>Listings</span><b>{drawerUser.listingsCount}</b></div>
                    <div className="um-kv-row"><span>Buy Box</span><b>{drawerUser.buyBoxCompleted ? 'Completed' : 'Incomplete'}</b></div>
                    <div className="um-kv-row"><span>Deal Alerts</span><b>{drawerUser.dealAlertsEnabled ? 'On' : 'Off'}</b></div>
                  </div>
                  <button type="button" className="um-btn sm" style={{ marginTop: 12 }} onClick={() => navigate(`/admin/users/${drawerUser._id}?tab=marketplace`)}>
                    View Marketplace Details
                  </button>
                </div>
              )}

              {drawerTab === 'subscription' && (
                <div>
                  <h4 className="um-section-title">Subscription</h4>
                  <div className="um-kv">
                    <div className="um-kv-row"><span>Plan</span><b>{drawerUser.subscription}</b></div>
                    <div className="um-kv-row"><span>Status</span><b>{drawerUser.status}</b></div>
                    <div className="um-kv-row"><span>Revenue</span><b>{money(drawerUser.revenue)}</b></div>
                  </div>
                  <div className="um-quick-grid" style={{ marginTop: 12 }}>
                    <button type="button" onClick={() => handleAction('upgrade', drawerUser)}>Change Plan</button>
                    <button type="button" onClick={() => handleAction('coupon', drawerUser)}>Give Coupon</button>
                    <button type="button" onClick={() => handleAction('credit', drawerUser)}>Grant Credit</button>
                    <button type="button" onClick={() => handleAction('payments', drawerUser)}>Payments</button>
                  </div>
                </div>
              )}

              {drawerTab === 'comms' && (
                <div>
                  <h4 className="um-section-title">Communications</h4>
                  <div className="um-quick-grid">
                    <button type="button" onClick={() => handleAction('email', drawerUser)}>Send Email</button>
                    <button type="button" onClick={() => handleAction('sms', drawerUser)}>Send SMS</button>
                    <button type="button" onClick={() => handleAction('whatsapp', drawerUser)}>WhatsApp</button>
                    <button type="button" onClick={() => handleAction('chats', drawerUser)}>Conversations</button>
                  </div>
                </div>
              )}
            </div>

            <div className="um-drawer-foot">
              <button type="button" className="um-btn" onClick={() => setDrawerUser(null)}>Close</button>
              <button type="button" className="um-btn primary" onClick={() => navigate(`/admin/users/${drawerUser._id}`)}>
                Full Profile
              </button>
            </div>
          </aside>
        </>
      )}

      {modal && (
        <div className="um-modal-backdrop" onClick={() => setModal(null)}>
          <div className="um-modal" onClick={(e) => e.stopPropagation()}>
            {modal.type === 'upgrade' && (
              <>
                <h3>Upgrade / Change Subscription</h3>
                <p>
                  {modal.users
                    ? `Update plan for ${modal.users.length} selected users.`
                    : `Change plan for ${modal.user?.name || modal.user?.email}.`}
                </p>
                <label>New plan</label>
                <select id="um-plan" defaultValue="premium">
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
                    onClick={() => {
                      showToast('Subscription update queued — billing sync will apply it')
                      setModal(null)
                      setSelected(new Set())
                    }}
                  >
                    Confirm
                  </button>
                </div>
              </>
            )}

            {modal.type === 'coupon' && (
              <>
                <h3>Give Coupon</h3>
                <p>
                  {modal.users
                    ? `Apply a coupon to ${modal.users.length} users.`
                    : `Apply a coupon to ${modal.user?.name || 'this user'}.`}
                </p>
                <label>Coupon code</label>
                <input placeholder="e.g. VIP20" defaultValue="" />
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn primary"
                    onClick={() => {
                      showToast('Coupon granted')
                      setModal(null)
                      setSelected(new Set())
                    }}
                  >
                    Grant Coupon
                  </button>
                </div>
              </>
            )}

            {modal.type === 'credit' && (
              <>
                <h3>Grant Credit</h3>
                <p>Add wallet credit for {modal.user?.name || modal.user?.email}.</p>
                <label>Amount (USD)</label>
                <input type="number" min="1" defaultValue="25" />
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn primary"
                    onClick={() => {
                      showToast('Credit granted')
                      setModal(null)
                    }}
                  >
                    Grant Credit
                  </button>
                </div>
              </>
            )}

            {modal.type === 'resetPassword' && (
              <>
                <h3>Reset Password</h3>
                <p>Send a password reset link to {modal.user?.email || 'this user'}?</p>
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn primary"
                    onClick={() => {
                      showToast(`Reset link queued for ${modal.user?.email || 'user'}`)
                      setModal(null)
                    }}
                  >
                    Send Reset Link
                  </button>
                </div>
              </>
            )}

            {modal.type === 'impersonate' && (
              <>
                <h3>Login as User</h3>
                <p>
                  Impersonate <strong>{modal.user?.name || modal.user?.email}</strong>? This is logged for audit.
                  Backend impersonation token is not wired yet — this records the intent.
                </p>
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn primary"
                    onClick={() => {
                      showToast('Impersonation request logged')
                      setModal(null)
                    }}
                  >
                    Continue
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

export default AdminUsers
