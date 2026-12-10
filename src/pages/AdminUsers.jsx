import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiCall } from '../hooks/useApiCall'
import {
  useAdminUsers,
  useAdminProperties,
  useAdminControlCenter,
  useCreateAdminUser,
  useUpdateAdminUser,
  useUpdateAdminUserSubscription,
  useResetAdminUserPassword,
  useImpersonateAdminUser,
  adminQueryKeys,
} from '../hooks/useAdminQueries'
import AdminUsersTable from '../components/Tables/AdminUsersTable'
import AdminDrawer from '../components/Drawer/AdminDrawer'
import config from '../api/config'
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
import { KpiGrid, KpiCard, Select } from '../components/ui'
import { capitalizeWords } from '../utils/formatName'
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

const filtersFromSearch = (params) => {
  const role = params.get('role')
  const filter = params.get('filter')
  const buyBox = params.get('buyBox')
  return {
    ...DEFAULT_FILTERS,
    role: role || 'all',
    buyBox: buyBox === 'yes' ? 'yes' : 'all',
    subscription: filter === 'subscribers' ? 'paid' : 'all',
  }
}

const AdminUsers = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(8)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(() => filtersFromSearch(searchParams))
  const [selected, setSelected] = useState(() => new Set())
  const [drawerUser, setDrawerUser] = useState(null)
  const [drawerTab, setDrawerTab] = useState('profile')
  const [metaTick, setMetaTick] = useState(0)
  const [toast, setToast] = useState('')
  const [modal, setModal] = useState(null)
  const [notesDraft, setNotesDraft] = useState('')
  const [activeKpi, setActiveKpi] = useState(null)
  const [addUserOpen, setAddUserOpen] = useState(false)
  const [addUserDraft, setAddUserDraft] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    plan: 'Free',
    dealAlertsEnabled: true,
  })
  const [addUserError, setAddUserError] = useState('')
  const [createdCreds, setCreatedCreds] = useState(null)

  const queryClient = useQueryClient()
  const { error, refetch, isFetching } = useAdminUsers(1, 10)
  const { data: allData, isLoading, refetch: refetchAll } = useAdminUsers(1, 1000)
  const { data: propsData } = useAdminProperties(1, 1000)
  const { apiCall } = useApiCall()
  // Real saved Buy Box count (same source as the Buy Boxes page)
  const { data: boxData } = useQuery({
    queryKey: ['admin', 'buyboxCount'],
    queryFn: () => apiCall('/admin/buyboxes?limit=1'),
    staleTime: 60 * 1000,
  })
  const { data: ccData } = useAdminControlCenter()
  const createUserMutation = useCreateAdminUser()
  const updateUserMutation = useUpdateAdminUser()
  const updateSubMutation = useUpdateAdminUserSubscription()
  const resetPasswordMutation = useResetAdminUserPassword()
  const impersonateMutation = useImpersonateAdminUser()

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2800)
  }

  const bumpMeta = (userId, patch) => {
    setUserMeta(userId, patch)
    setMetaTick((t) => t + 1)
  }

  const patchUsersCache = (userId, patch) => {
    const id = String(userId)
    queryClient.setQueriesData({ queryKey: ['admin', 'users'] }, (old) => {
      if (!old?.data || !Array.isArray(old.data)) return old
      return {
        ...old,
        data: old.data.map((u) => (String(u._id) === id ? { ...u, ...patch } : u)),
      }
    })
    queryClient.setQueryData(adminQueryKeys.userDetails(userId), (old) => {
      if (!old?.data?.user) return old
      return { ...old, data: { ...old.data, user: { ...old.data.user, ...patch } } }
    })
  }

  const patchTierCache = (userId, tier) => {
    const id = String(userId)
    queryClient.setQueryData(adminQueryKeys.controlCenter(), (old) => {
      if (!old?.data) return old
      return {
        ...old,
        data: {
          ...old.data,
          tierByUser: { ...(old.data.tierByUser || {}), [id]: tier },
        },
      }
    })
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
    const buyBoxes = boxData?.data?.totalAll ?? enriched.filter((u) => u.buyBoxCompleted).length
    const totalProps = propsData?.meta?.count ?? (propsData?.data || []).length
    const revenue = business.revenueThisMonth ?? null // paid Stripe invoices this month; null = unavailable
    const messages = mActivity.messagesSentToday ?? mActivity.newConversationsToday ?? 0
    return {
      users: allData?.meta?.count ?? enriched.length,
      usersDelta: trend7d(enriched),
      sellers,
      sellersDelta: trend7d(enriched.filter((u) => u.listingsCount > 0)),
      buyBoxes,
      buyBoxesDelta: trend7d(enriched.filter((u) => u.buyBoxCompleted)),
      revenue,
      revenueDelta: null,
      properties: totalProps,
      propertiesDelta: trend7d(propsData?.data || []),
      messages,
      messagesDelta: null,
    }
  }, [enriched, allData, propsData, business, mActivity, boxData])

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
      // "Seller" matches the Sellers stat card: anyone with listings or the Seller role
      if (filters.role === 'Seller') {
        if (!(u.listingsCount > 0 || u.role === 'Seller')) return false
      } else if (filters.role !== 'all' && u.role !== filters.role) return false
      if (filters.subscription === 'paid') {
        if (!u.subscription || u.subscription === 'Free') return false
      } else if (filters.subscription !== 'all' && u.subscription !== filters.subscription) {
        return false
      }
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

  useEffect(() => {
    setFilters((prev) => {
      const next = filtersFromSearch(searchParams)
      return {
        ...prev,
        role: next.role,
        buyBox: next.buyBox,
        subscription: next.subscription === 'paid'
          ? 'paid'
          : prev.subscription === 'paid'
            ? 'all'
            : prev.subscription,
      }
    })
  }, [searchParams])
  useEffect(() => { if (page > pages) setPage(pages) }, [page, pages])

  useEffect(() => {
    if (!drawerUser) return
    const fresh = enriched.find((u) => u._id === drawerUser._id)
    if (fresh) setDrawerUser(fresh)
  }, [enriched]) // eslint-disable-line react-hooks/exhaustive-deps

  const setFilter = (key, value) => {
    setActiveKpi(null)
    setFilters((f) => ({ ...f, [key]: value }))
  }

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

  const applyAccountStatus = async (users, accountStatus, label) => {
    const list = Array.isArray(users) ? users : [users]
    try {
      await Promise.all(
        list.map(async (u) => {
          await updateUserMutation.mutateAsync({ userId: u._id, accountStatus })
          patchUsersCache(u._id, { accountStatus })
          bumpMeta(u._id, { status: accountStatus === 'active' ? null : accountStatus })
        })
      )
      showToast(
        list.length === 1
          ? `${list[0].name || list[0].email || 'User'} ${label}`
          : `${list.length} users ${label}`
      )
      setSelected(new Set())
    } catch (e) {
      showToast(e?.message || `Could not ${label}`)
    }
  }

  const bulkSetStatus = (status) => {
    const accountStatus = status === 'paused' || status === 'suspended' ? status : 'active'
    applyAccountStatus(selectedUsers, accountStatus, `marked ${status}`)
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
        applyAccountStatus(user, 'paused', 'paused')
        break
      case 'suspend':
        applyAccountStatus(user, 'suspended', 'suspended')
        break
      case 'reactivate':
        applyAccountStatus(user, 'active', 'reactivated')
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
      case 'chats':
        navigate(`/admin/chats?user=${user._id}`)
        break
      case 'loginHistory':
      case 'ipHistory':
      case 'devices':
        navigate(`/admin/users/${user._id}?tab=activity`)
        break
      case 'resetPassword':
        setModal({ type: 'resetPassword', user, result: null })
        break
      case 'verifyEmail':
        updateUserMutation
          .mutateAsync({ userId: user._id, emailVerified: true })
          .then(() => {
            patchUsersCache(user._id, { emailVerified: true })
            bumpMeta(user._id, { emailVerified: true })
            showToast(`Email verified for ${user.email || 'user'}`)
          })
          .catch((e) => showToast(e?.message || 'Could not verify email'))
        break
      case 'verifyPhone':
        if (!user.phone) {
          showToast('No phone on file to verify')
          break
        }
        showToast('Phone verification is not tracked on the server yet — nothing was changed.')
        break
      case 'notes':
        setDrawerUser(user)
        setDrawerTab('notes')
        setNotesDraft(user.notes || user.adminNotes || '')
        break
      case 'tags':
        setDrawerUser(user)
        setDrawerTab('notes')
        break
      default:
        showToast('Unknown action')
    }
  }

  const openDrawer = (user) => {
    setDrawerUser(user)
    setDrawerTab('profile')
    setNotesDraft(user.notes || user.adminNotes || '')
  }

  const openAddUser = () => {
    setAddUserError('')
    setCreatedCreds(null)
    setAddUserDraft({
      name: '',
      email: '',
      phone: '',
      password: '',
      plan: 'Free',
      dealAlertsEnabled: true,
    })
    setAddUserOpen(true)
  }

  const submitAddUser = async () => {
    setAddUserError('')
    const name = addUserDraft.name.trim()
    const email = addUserDraft.email.trim()
    if (!name) {
      setAddUserError('Name is required')
      return
    }
    if (!email || !email.includes('@')) {
      setAddUserError('A valid email is required')
      return
    }
    try {
      const res = await createUserMutation.mutateAsync({
        name,
        email,
        phone: addUserDraft.phone.trim() || undefined,
        password: addUserDraft.password.trim() || undefined,
        dealAlertsEnabled: addUserDraft.dealAlertsEnabled,
      })
      const created = res?.data || res
      if (created?._id) {
        if (addUserDraft.plan && addUserDraft.plan !== 'Free') {
          const tier =
            addUserDraft.plan === 'VIP' ? 'vip' : 'premium'
          await updateSubMutation.mutateAsync({
            userId: created._id,
            plan: addUserDraft.plan,
          })
          patchTierCache(created._id, tier)
        }
      }
      await refetchAll()
      const tempPw = addUserDraft.password.trim() || created?.temporaryPassword || email
      setCreatedCreds({ email, password: tempPw, name })
      showToast(`${name} created — verified, no email confirmation needed`)
      if (created?._id) {
        openDrawer(enrichUser(created, {
          listingCount: 0,
          tier: null,
          meta: getUserMeta(created._id),
        }))
      }
    } catch (err) {
      setAddUserError(err?.message || 'Failed to create user')
    }
  }

  const saveNotes = async () => {
    if (!drawerUser) return
    try {
      const res = await updateUserMutation.mutateAsync({
        userId: drawerUser._id,
        adminNotes: notesDraft,
      })
      const saved = res?.data || {}
      patchUsersCache(drawerUser._id, {
        adminNotes: saved.adminNotes ?? notesDraft,
      })
      setDrawerUser((u) => (u && String(u._id) === String(drawerUser._id)
        ? { ...u, adminNotes: saved.adminNotes ?? notesDraft, notes: saved.adminNotes ?? notesDraft }
        : u))
      setDrawerTab('notes')
      showToast('Admin notes saved')
    } catch (e) {
      showToast(e?.message || 'Could not save notes')
    }
  }

  const toggleTag = async (tag) => {
    if (!drawerUser) return
    const tags = new Set(drawerUser.tags || drawerUser.adminTags || [])
    if (tags.has(tag)) tags.delete(tag)
    else tags.add(tag)
    const nextTags = [...tags]
    try {
      const res = await updateUserMutation.mutateAsync({
        userId: drawerUser._id,
        adminTags: nextTags,
      })
      const saved = res?.data?.adminTags || nextTags
      patchUsersCache(drawerUser._id, { adminTags: saved })
      setDrawerUser((u) => (u && String(u._id) === String(drawerUser._id)
        ? { ...u, adminTags: saved, tags: saved }
        : u))
    } catch (e) {
      showToast(e?.message || 'Could not update tags')
    }
  }

  const kpis = [
    { id: 'users', tone: 'blue', icon: 'users', label: 'Users', value: stats.users, delta: stats.usersDelta, hint: 'Showing all users' },
    { id: 'sellers', tone: 'purple', icon: 'sellers', label: 'Sellers', value: stats.sellers, delta: stats.sellersDelta, hint: 'Filtered to sellers' },
    { id: 'buybox', tone: 'green', icon: 'buybox', label: 'Buy Boxes', value: stats.buyBoxes, delta: stats.buyBoxesDelta, hint: 'Filtered to users with buy boxes' },
    { id: 'revenue', tone: 'orange', icon: 'revenue', label: 'Revenue (MTD)', value: stats.revenue == null ? 'N/A' : money(stats.revenue), delta: stats.revenueDelta, hint: 'Paid invoices this month; filtered to paid subscribers' },
    { id: 'properties', tone: 'cyan', icon: 'properties', label: 'Properties', value: stats.properties, delta: stats.propertiesDelta, hint: 'Opening properties' },
    { id: 'messages', tone: 'pink', icon: 'messages', label: 'Messages', value: stats.messages, delta: stats.messagesDelta, hint: 'Opening chats' },
  ]

  const onKpiClick = (kpi) => {
    if (kpi.id === 'properties') {
      navigate('/admin/properties')
      return
    }
    if (kpi.id === 'messages') {
      navigate('/admin/chats')
      return
    }

    const next = activeKpi === kpi.id ? null : kpi.id
    setActiveKpi(next)
    setPage(1)

    if (!next) {
      setFilters((f) => ({ ...f, role: 'all', buyBox: 'all', subscription: 'all' }))
      showToast('Filter cleared')
      return
    }

    if (kpi.id === 'users') {
      setFilters((f) => ({ ...f, role: 'all', buyBox: 'all', subscription: 'all' }))
    } else if (kpi.id === 'sellers') {
      setFilters((f) => ({ ...f, role: 'Seller', buyBox: 'all', subscription: 'all' }))
    } else if (kpi.id === 'buybox') {
      setFilters((f) => ({ ...f, role: 'all', buyBox: 'yes', subscription: 'all' }))
    } else if (kpi.id === 'revenue') {
      setFilters((f) => ({ ...f, role: 'all', buyBox: 'all', subscription: 'paid' }))
    }

    showToast(kpi.hint)
    window.setTimeout(() => {
      document.getElementById('um-users-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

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
          <button type="button" className="um-btn primary" onClick={openAddUser}>
            <Icon name="plus" size={14} /> Add User
          </button>
        </div>
      </header>

      <KpiGrid cols={kpis.length}>
        {kpis.map((k) => (
          <KpiCard
            key={k.id}
            tone={k.tone}
            icon={<Icon name={k.icon} size={15} />}
            label={k.label}
            value={isLoading ? '…' : k.value}
            delta={k.delta}
            deltaLabel="new vs prior week"
            title={k.hint}
            active={activeKpi === k.id}
            onClick={() => onKpiClick(k)}
          />
        ))}
      </KpiGrid>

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
          <Select className="um-select" value={filters.role} onChange={(e) => setFilter('role', e.target.value)}>
            <option value="all">All Roles</option>
            <option value="Buyer">Buyer</option>
            <option value="Seller">Seller</option>
            <option value="Investor">Investor</option>
            <option value="Admin">Admin</option>
          </Select>
          <Select className="um-select" value={filters.subscription} onChange={(e) => setFilter('subscription', e.target.value)}>
            <option value="all">All Subscriptions</option>
            <option value="paid">Subscribers</option>
            <option value="Free">Free</option>
            <option value="Premium">Premium</option>
            <option value="Pro">Pro</option>
            <option value="VIP">VIP</option>
          </Select>
          <Select className="um-select" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="suspended">Suspended</option>
            <option value="inactive">Inactive</option>
          </Select>
          <Select className="um-select" value={filters.verification} onChange={(e) => setFilter('verification', e.target.value)}>
            <option value="all">All Verified</option>
            <option value="verified">Verified</option>
            <option value="unverified">Unverified</option>
          </Select>
          <Select className="um-select" value={filters.buyBox} onChange={(e) => setFilter('buyBox', e.target.value)}>
            <option value="all">Buy Box</option>
            <option value="yes">Has Buy Box</option>
            <option value="no">No Buy Box</option>
          </Select>
          <Select className="um-select" value={filters.registered} onChange={(e) => setFilter('registered', e.target.value)}>
            <option value="all">Registration</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </Select>
          <Select className="um-select" value={filters.lastActive} onChange={(e) => setFilter('lastActive', e.target.value)}>
            <option value="all">Last Active</option>
            <option value="7d">Active 7 days</option>
            <option value="30d">Active 30 days</option>
            <option value="inactive">Inactive 30+</option>
          </Select>
          {countries.length > 0 && (
            <Select className="um-select" value={filters.country} onChange={(e) => setFilter('country', e.target.value)}>
              <option value="all">All Countries</option>
              {countries.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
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
            <button type="button" className="um-btn sm" onClick={() => navigate('/admin/buyboxes')}>Send SMS</button>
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

      <AdminDrawer
        open={!!drawerUser}
        onClose={() => setDrawerUser(null)}
        title={drawerUser?.name || 'User'}
        subtitle={`${drawerUser?.role || ''} · ${drawerUser?.subscription || ''}`}
        badge={drawerUser?.status}
        avatar={drawerUser ? { src: drawerUser.imgUrl, fallback: (drawerUser.name || '?').charAt(0) } : undefined}
        tabs={[
          { id: 'profile', label: 'Overview' },
          { id: 'activity', label: 'Activity' },
          { id: 'marketplace', label: 'Properties' },
          { id: 'subscription', label: 'Subscription' },
          { id: 'comms', label: 'Messages' },
          { id: 'security', label: 'Security' },
          { id: 'notes', label: 'Notes' },
        ]}
        activeTab={drawerTab}
        onTabChange={(id) => {
          setDrawerTab(id)
          if (id === 'notes' && drawerUser) setNotesDraft(drawerUser.notes || '')
        }}
        onPrev={(() => { const idx = filtered.findIndex((u) => u._id === drawerUser?._id); return idx > 0 ? () => { openDrawer(filtered[idx - 1]); } : null })()}
        onNext={(() => { const idx = filtered.findIndex((u) => u._id === drawerUser?._id); return idx >= 0 && idx < filtered.length - 1 ? () => { openDrawer(filtered[idx + 1]); } : null })()}
        actions={
          <>
            <button type="button" className="adrawer-btn" onClick={() => drawerUser && navigate(`/admin/users/${drawerUser._id}`)}>Full Profile</button>
            <button type="button" className="adrawer-btn primary" onClick={() => drawerUser && handleAction('email', drawerUser)}>Email</button>
          </>
        }
        width={680}
      >
        {drawerUser && drawerTab === 'profile' && (
          <>
            <div className="adrawer-section">
              <div className="adrawer-section-title">Contact</div>
              <dl className="adrawer-kv">
                <dt>Full Name</dt><dd>{drawerUser.name || '—'}</dd>
                <dt>Email</dt><dd>{drawerUser.email || '—'}</dd>
                <dt>Phone</dt><dd>{drawerUser.phone || '—'}</dd>
                <dt>Role</dt><dd>{drawerUser.role}</dd>
                <dt>Subscription</dt><dd>{drawerUser.subscription}</dd>
                <dt>Member Since</dt><dd>{formatDate(drawerUser.registeredAt)}</dd>
                <dt>Last Active</dt><dd>{timeAgo(drawerUser.lastActive)}</dd>
                <dt>Country</dt><dd>{drawerUser.country}</dd>
                <dt>Verified</dt><dd>{drawerUser.verified ? 'Yes ✓' : 'No'}</dd>
              </dl>
            </div>
            <div className="adrawer-section">
              <div className="adrawer-section-title">Quick Actions</div>
              <div className="adrawer-actions">
                {[
                  { id: 'pause', label: 'Pause' },
                  { id: 'suspend', label: 'Suspend' },
                  { id: 'email', label: 'Email' },
                  { id: 'upgrade', label: 'Upgrade' },
                  { id: 'credit', label: 'Credit' },
                ].map((a) => (
                  <button key={a.id} type="button" className="adrawer-btn" onClick={() => handleAction(a.id, drawerUser)}>{a.label}</button>
                ))}
              </div>
            </div>
            <div className="adrawer-section">
              <div className="adrawer-section-title">Tags</div>
              <div className="um-tags">
                {TAG_OPTIONS.map((tag) => (
                  <button key={tag} type="button" className={`um-tag${(drawerUser.tags || []).includes(tag) ? ' active' : ''}`} onClick={() => toggleTag(tag)}>{tag}</button>
                ))}
              </div>
              <button type="button" className="adrawer-btn" style={{ marginTop: 10 }} onClick={() => setDrawerTab('notes')}>
                Open Notes
              </button>
            </div>
          </>
        )}

        {drawerUser && drawerTab === 'activity' && (
          <div className="adrawer-section">
            <dl className="adrawer-kv">
              <dt>Last Active</dt><dd>{timeAgo(drawerUser.lastActive)}</dd>
              <dt>Last IP</dt><dd>{drawerUser.lastIp}</dd>
              <dt>Registered</dt><dd>{formatDate(drawerUser.registeredAt, true)}</dd>
              <dt>Status</dt><dd>{drawerUser.status}</dd>
            </dl>
            <button type="button" className="adrawer-btn" style={{ marginTop: 14 }} onClick={() => navigate(`/admin/users/${drawerUser._id}?tab=activity`)}>Open Full Activity</button>
          </div>
        )}

        {drawerUser && drawerTab === 'marketplace' && (
          <div className="adrawer-section">
            <dl className="adrawer-kv">
              <dt>Listings</dt><dd>{drawerUser.listingsCount}</dd>
              <dt>Buy Box</dt><dd>{drawerUser.buyBoxCompleted ? 'Completed' : 'Incomplete'}</dd>
              <dt>Deal Alerts</dt><dd>{drawerUser.dealAlertsEnabled ? 'On' : 'Off'}</dd>
            </dl>
            <button type="button" className="adrawer-btn" style={{ marginTop: 12 }} onClick={() => navigate(`/admin/users/${drawerUser._id}?tab=marketplace`)}>View Properties</button>
          </div>
        )}

        {drawerUser && drawerTab === 'subscription' && (
          <div className="adrawer-section">
            <dl className="adrawer-kv">
              <dt>Plan</dt><dd>{drawerUser.subscription}</dd>
              <dt>Status</dt><dd>{drawerUser.status}</dd>
              <dt>Revenue</dt><dd>{money(drawerUser.revenue)}</dd>
            </dl>
            <div className="adrawer-actions" style={{ marginTop: 12 }}>
              <button type="button" className="adrawer-btn" onClick={() => handleAction('upgrade', drawerUser)}>Change Plan</button>
              <button type="button" className="adrawer-btn" onClick={() => handleAction('coupon', drawerUser)}>Give Coupon</button>
              <button type="button" className="adrawer-btn" onClick={() => handleAction('credit', drawerUser)}>Grant Credit</button>
            </div>
          </div>
        )}

        {drawerUser && drawerTab === 'comms' && (
          <div className="adrawer-section">
            <div className="adrawer-actions">
              <button type="button" className="adrawer-btn" onClick={() => handleAction('email', drawerUser)}>Send Email</button>
              <button type="button" className="adrawer-btn" onClick={() => handleAction('sms', drawerUser)}>Send SMS</button>
              <button type="button" className="adrawer-btn" onClick={() => handleAction('chats', drawerUser)}>View Conversations</button>
            </div>
          </div>
        )}

        {drawerUser && drawerTab === 'security' && (
          <div className="adrawer-section">
            <dl className="adrawer-kv">
              <dt>Last IP</dt><dd>{drawerUser.lastIp}</dd>
              <dt>Verified</dt><dd>{drawerUser.verified ? 'Yes' : 'No'}</dd>
              <dt>Status</dt><dd>{drawerUser.status}</dd>
            </dl>
            <div className="adrawer-actions" style={{ marginTop: 12 }}>
              <button type="button" className="adrawer-btn" onClick={() => handleAction('resetPassword', drawerUser)}>Reset Password</button>
              <button type="button" className="adrawer-btn" onClick={() => handleAction('suspend', drawerUser)}>Suspend</button>
              <button type="button" className="adrawer-btn" onClick={() => handleAction('impersonate', drawerUser)}>Login As</button>
            </div>
          </div>
        )}

        {drawerUser && drawerTab === 'notes' && (
          <div className="adrawer-section">
            <div className="adrawer-section-title">Admin Notes</div>
            <textarea
              className="um-notes-ta"
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Internal notes for this user…"
              style={{ width: '100%', minHeight: 140, border: '1px solid #ECEEF2', borderRadius: 10, padding: 12, fontSize: 13, fontFamily: 'inherit', resize: 'vertical' }}
            />
            <div className="adrawer-section-title" style={{ marginTop: 14 }}>Tags</div>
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
            {drawerUser.notes ? (
              <div className="um-notes-saved" style={{ marginTop: 14, padding: 12, background: '#F9FAFB', border: '1px solid #ECEEF2', borderRadius: 10 }}>
                <div className="adrawer-section-title" style={{ marginBottom: 6 }}>Saved note</div>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{drawerUser.notes}</p>
              </div>
            ) : null}
            <button type="button" className="adrawer-btn primary" style={{ marginTop: 12 }} onClick={saveNotes}>
              Save Notes
            </button>
          </div>
        )}
      </AdminDrawer>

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
                <Select
                  id="um-plan"
                  defaultValue={modal.user?.subscription || modal.users?.[0]?.subscription || 'Premium'}
                >
                  <option value="Free">Free</option>
                  <option value="Premium">Premium</option>
                  <option value="Pro">Pro</option>
                  <option value="VIP">VIP</option>
                </Select>
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn primary"
                    disabled={updateSubMutation.isPending}
                    onClick={async () => {
                      const plan = document.getElementById('um-plan')?.value || 'Free'
                      const targets = modal.users?.length
                        ? modal.users
                        : (modal.user ? [modal.user] : [])
                      if (!targets.length) {
                        showToast('No user selected')
                        return
                      }
                      const tier =
                        plan === 'VIP' ? 'vip' : plan === 'Free' ? 'basic' : 'premium'
                      try {
                        await Promise.all(
                          targets.map(async (u) => {
                            await updateSubMutation.mutateAsync({ userId: u._id, plan })
                            patchTierCache(u._id, tier)
                            bumpMeta(u._id, { subscription: undefined })
                          })
                        )
                        const label = targets.length === 1
                          ? (targets[0].name || targets[0].email || 'User')
                          : `${targets.length} users`
                        showToast(`${label} → ${plan}`)
                        setModal(null)
                        setSelected(new Set())
                        if (drawerUser && targets.some((u) => u._id === drawerUser._id)) {
                          setDrawerTab('subscription')
                        }
                      } catch (e) {
                        showToast(e?.message || 'Could not update subscription')
                      }
                    }}
                  >
                    {updateSubMutation.isPending ? 'Saving…' : 'Confirm'}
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
                <input id="um-coupon" placeholder="e.g. VIP20" defaultValue="" />
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn primary"
                    onClick={() => {
                      const code = (document.getElementById('um-coupon')?.value || '').trim().toUpperCase()
                      if (!code) {
                        showToast('Enter a coupon code')
                        return
                      }
                      const targets = modal.users?.length
                        ? modal.users
                        : (modal.user ? [modal.user] : [])
                      // Coupons are not connected to billing yet. Never claim success
                      // for something that was only stored in this browser.
                      void targets
                      showToast('Coupons are not connected to billing yet - nothing was granted.')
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
                <input id="um-credit" type="number" min="1" defaultValue="25" />
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    type="button"
                    className="um-btn primary"
                    onClick={() => {
                      const amount = Number(document.getElementById('um-credit')?.value || 0)
                      if (!amount || amount < 1) {
                        showToast('Enter a valid credit amount')
                        return
                      }
                      // Wallet credit has no backend yet; do not fake a balance.
                      showToast('Wallet credits are not connected to billing yet - nothing was granted.')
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
                {modal.result ? (
                  <>
                    <p>Temporary password for <strong>{modal.user?.email}</strong>:</p>
                    <p><code>{modal.result.temporaryPassword}</code></p>
                    <div className="um-modal-actions">
                      <button
                        type="button"
                        className="um-btn"
                        onClick={() => {
                          navigator.clipboard?.writeText(modal.result.temporaryPassword)
                          showToast('Password copied')
                        }}
                      >
                        Copy
                      </button>
                      <button type="button" className="um-btn primary" onClick={() => setModal(null)}>Done</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p>Generate a temporary password for {modal.user?.email || 'this user'}?</p>
                    <div className="um-modal-actions">
                      <button type="button" className="um-btn" onClick={() => setModal(null)}>Cancel</button>
                      <button
                        type="button"
                        className="um-btn primary"
                        disabled={resetPasswordMutation.isPending}
                        onClick={async () => {
                          try {
                            const res = await resetPasswordMutation.mutateAsync({ userId: modal.user._id })
                            const temporaryPassword = res?.data?.temporaryPassword
                            setModal({ type: 'resetPassword', user: modal.user, result: { temporaryPassword } })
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

            {modal.type === 'impersonate' && (
              <>
                <h3>Login as User</h3>
                <p>
                  Open the live site as <strong>{modal.user?.name || modal.user?.email}</strong>?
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
                        const res = await impersonateMutation.mutateAsync(modal.user._id)
                        const token = res?.data?.token
                        if (!token) throw new Error('No impersonation token returned')
                        const base = (config.weburl || 'https://deals-off-market-inky.vercel.app').replace(/\/+$/, '')
                        window.open(`${base}/?impersonate=${encodeURIComponent(token)}`, '_blank', 'noopener,noreferrer')
                        showToast(`Opened session for ${modal.user?.name || modal.user?.email}`)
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
          </div>
        </div>
      )}

      {addUserOpen && (
        <div className="um-modal-backdrop" onClick={() => !createUserMutation.isPending && setAddUserOpen(false)}>
          <div
            className={`um-modal${createdCreds ? ' um-modal-success' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Add User</h3>
            <p>
              Create an account from the admin panel. Email verification is skipped —
              the user can sign in immediately.
            </p>
            {createdCreds ? (
              <div className="um-add-success">
                <p className="um-add-success-msg">
                  <strong>{createdCreds.name}</strong> was created and marked verified.
                </p>
                <dl className="um-add-creds">
                  <div>
                    <dt>Email</dt>
                    <dd>{createdCreds.email}</dd>
                  </div>
                  <div>
                    <dt>Password</dt>
                    <dd><code>{createdCreds.password}</code></dd>
                  </div>
                </dl>
                <p className="um-add-hint">Share these credentials with the user. They can change the password after login.</p>
                <div className="um-modal-actions">
                  <button
                    type="button"
                    className="um-btn"
                    onClick={() => {
                      navigator.clipboard?.writeText(`${createdCreds.email}\n${createdCreds.password}`)
                      showToast('Credentials copied')
                    }}
                  >
                    Copy credentials
                  </button>
                  <button type="button" className="um-btn primary" onClick={() => setAddUserOpen(false)}>Done</button>
                </div>
              </div>
            ) : (
              <>
                <label>Full name</label>
                <input
                  value={addUserDraft.name}
                  onChange={(e) => setAddUserDraft((d) => ({ ...d, name: capitalizeWords(e.target.value) }))}
                  placeholder="Jane Buyer"
                  autoFocus
                />
                <label>Email</label>
                <input
                  type="email"
                  value={addUserDraft.email}
                  onChange={(e) => setAddUserDraft((d) => ({ ...d, email: e.target.value }))}
                  placeholder="jane@example.com"
                />
                <label>Phone <em>(optional)</em></label>
                <input
                  value={addUserDraft.phone}
                  onChange={(e) => setAddUserDraft((d) => ({ ...d, phone: e.target.value }))}
                  placeholder="+1 (216) 555-0100"
                />
                <label>Password <em>(optional — defaults to email)</em></label>
                <input
                  type="text"
                  value={addUserDraft.password}
                  onChange={(e) => setAddUserDraft((d) => ({ ...d, password: e.target.value }))}
                  placeholder="Leave blank to use email as password"
                />
                <label>Plan</label>
                <Select
                  value={addUserDraft.plan}
                  onChange={(e) => setAddUserDraft((d) => ({ ...d, plan: e.target.value }))}
                >
                  <option value="Free">Free</option>
                  <option value="Premium">Premium</option>
                  <option value="Pro">Pro</option>
                  <option value="VIP">VIP</option>
                </Select>
                <label className="um-check-row">
                  <input
                    type="checkbox"
                    checked={addUserDraft.dealAlertsEnabled}
                    onChange={(e) => setAddUserDraft((d) => ({ ...d, dealAlertsEnabled: e.target.checked }))}
                  />
                  Enable deal alerts
                </label>
                <p className="um-add-hint">Verified: Yes — no confirmation email will be sent.</p>
                {addUserError ? <p className="um-add-error">{addUserError}</p> : null}
                <div className="um-modal-actions">
                  <button type="button" className="um-btn" onClick={() => setAddUserOpen(false)} disabled={createUserMutation.isPending}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="um-btn primary"
                    onClick={submitAddUser}
                    disabled={createUserMutation.isPending}
                  >
                    {createUserMutation.isPending ? 'Creating…' : 'Create User'}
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
