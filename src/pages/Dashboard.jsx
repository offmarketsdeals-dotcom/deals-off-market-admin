import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  useAdminUsers,
  useAdminProperties,
  useAdminControlCenter,
} from '../hooks/useAdminQueries'
import { capitalizeWords } from '../utils/formatName'
import './Dashboard.css'

const I = {
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  sparkles: <><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /><path d="M20 3v4" /><path d="M22 5h-4" /><path d="M4 17v2" /><path d="M5 18H3" /></>,
  star: <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />,
  target: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>,
  dollarCircle: <><circle cx="12" cy="12" r="10" /><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" /><path d="M12 18V6" /></>,
  home: <><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>,
  eye: <><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /><circle cx="12" cy="12" r="3" /></>,
  heart: <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />,
  msgCircle: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
  message: <path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z" />,
  tag: <><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" /><circle cx="7.5" cy="7.5" r=".5" fill="currentColor" /></>,
  userCheck: <><path d="m16 11 2 2 4-4" /><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></>,
  userPlus: <><path d="M2 21a8 8 0 0 1 13.292-6" /><circle cx="10" cy="8" r="5" /><path d="M19 16v6" /><path d="M22 19h-6" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,
  chevron: <polyline points="6 9 12 15 18 9" />,
  bell: <><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  shield: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></>,
  alert: <><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
}

const Icon = ({ name, size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {I[name]}
  </svg>
)

const moneyOrNA = (v) => (v == null ? 'N/A' : `$${Number(v).toLocaleString()}`)
const daysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(0, 0, 0, 0)
  return d
}
const timeAgo = (date) => {
  if (!date) return '—'
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} mins ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hrs ago`
  const dd = Math.floor(hrs / 24)
  return `${dd} ${dd === 1 ? 'day' : 'days'} ago`
}
const displayName = (u) => {
  if (!u) return 'Unknown'
  const n = capitalizeWords(u.name || u.fullName) || u.name || u.email
  return n || 'Unknown'
}
const sellerBadges = (user, tier) => {
  const badges = []
  const t = String(tier || user?.subscription || user?.plan || '').toLowerCase()
  if (t === 'vip') badges.push({ label: 'VIP', tone: 'vip' })
  else if (t === 'premium') badges.push({ label: 'Premium', tone: 'premium' })
  if (user?.phone || user?.googleId || user?.verified) badges.push({ label: 'Verified', tone: 'verified' })
  if (user?.buyBoxCompleted) badges.push({ label: 'Pro Investor', tone: 'pro' })
  return badges
}
const RANGE_OPTIONS = [
  { key: '7d', label: 'Last 7 days', tag: '7d', phrase: 'in the last 7 days', title: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days', tag: '30d', phrase: 'in the last 30 days', title: 'Last 30 days' },
  { key: '90d', label: 'Last 90 days', tag: '90d', phrase: 'in the last 90 days', title: 'Last 90 days' },
  { key: 'mtd', label: 'Month to date', tag: 'MTD', phrase: 'this month', title: 'This month' },
  { key: 'qtd', label: 'Quarter to date', tag: 'QTD', phrase: 'this quarter', title: 'This quarter' },
  { key: 'ytd', label: 'Year to date', tag: 'YTD', phrase: 'this year', title: 'This year' },
  { key: 'custom', label: 'Custom range', tag: 'Range', phrase: 'in the selected range', title: 'Selected range' },
]
const isoDay = (d) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
const fmtDay = (d) => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
// Start of the selected window in the browser's timezone (only used as a fallback until the server answers).
const localRangeStart = (key, from) => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  if (key === '7d') d.setDate(d.getDate() - 6)
  else if (key === '30d') d.setDate(d.getDate() - 29)
  else if (key === '90d') d.setDate(d.getDate() - 89)
  else if (key === 'mtd') d.setDate(1)
  else if (key === 'qtd') { d.setMonth(Math.floor(d.getMonth() / 3) * 3, 1) }
  else if (key === 'ytd') { d.setMonth(0, 1) }
  else if (key === 'custom' && from) return new Date(`${from}T00:00:00`)
  return d
}
const statusTone = (status) => {
  const s = String(status || '').toLowerCase()
  if (s === 'active') return 'green'
  if (s === 'sold') return 'blue'
  if (s === 'pending' || s === 'waiting') return 'orange'
  return 'slate'
}

const Kpi = ({ tone, icon, label, value, sub, compact, wide, onClick }) => {
  const clickable = typeof onClick === 'function'
  return (
    <button
      type="button"
      className={`ds-kpi k-${tone}${compact ? ' compact' : ''}${wide ? ' wide' : ''}${clickable ? ' is-link' : ''}`}
      onClick={clickable ? onClick : undefined}
      disabled={!clickable}
    >
      <span className="ds-kpi-head">
        <span className="ds-kpi-label">{label}</span>
        <span className="ds-kpi-icon"><Icon name={icon} size={14} /></span>
      </span>
      <span className="ds-kpi-value">{typeof value === 'number' ? value.toLocaleString() : value}</span>
      {sub ? <span className="ds-kpi-sub">{sub}</span> : null}
    </button>
  )
}

const Dashboard = () => {
  const navigate = useNavigate()
  const [datePreset, setDatePreset] = useState('7d')
  const [customFrom, setCustomFrom] = useState(() => isoDay(daysAgo(6)))
  const [customTo, setCustomTo] = useState(() => isoDay(new Date()))
  const [toast, setToast] = useState('')

  const customValid = !!customFrom && !!customTo && customFrom <= customTo
  const rangeParam = useMemo(
    () => (datePreset === 'custom'
      ? (customValid ? { key: 'custom', from: customFrom, to: customTo } : { key: '7d' })
      : { key: datePreset }),
    [datePreset, customFrom, customTo, customValid],
  )
  const rangeOpt = RANGE_OPTIONS.find((o) => o.key === datePreset) || RANGE_OPTIONS[0]

  const { data: usersData } = useAdminUsers(1, 1000)
  const { data: propertiesData } = useAdminProperties(1, 1000)
  const { data: ccData } = useAdminControlCenter(rangeParam)
  const cc = ccData?.data || {}

  const allUsers = useMemo(() => usersData?.data || [], [usersData])
  const allProperties = useMemo(() => propertiesData?.data || [], [propertiesData])

  const metrics = useMemo(() => {
    const totalUsers = usersData?.meta?.count ?? allUsers.length
    const totalProperties = propertiesData?.meta?.count ?? allProperties.length
    const active = allProperties.filter((p) => p.propertyStatus === 'active').length
    const buyBoxUsers = allUsers.filter((u) => u.buyBoxCompleted)
    const withoutBuyBox = allUsers.filter((u) => !u.buyBoxCompleted).length
    // Fallback counts for the selected range (the server's rangeStats take priority once loaded).
    const rangeStart = localRangeStart(rangeParam.key, rangeParam.from)
    const rangeEnd = rangeParam.key === 'custom' && rangeParam.to ? new Date(`${rangeParam.to}T23:59:59.999`) : new Date()
    const inWindow = (v) => v && new Date(v) >= rangeStart && new Date(v) <= rangeEnd
    const newUsersInRange = allUsers.filter((u) => inWindow(u.createdAt)).length
    const newPropsInRange = allProperties.filter((p) => inWindow(p.createdAt)).length

    const userById = {}
    allUsers.forEach((u) => { userById[String(u._id)] = u })

    const tierByUser = cc.tierByUser || {}
    let freeUsers = 0
    let premiumUsers = 0
    let vipUsers = 0
    allUsers.forEach((u) => {
      const raw = String(tierByUser[String(u._id)] || u.subscription || u.plan || 'free').toLowerCase()
      if (raw === 'vip') vipUsers += 1
      else if (raw === 'premium') premiumUsers += 1
      else freeUsers += 1
    })
    const ccBiz = cc.business || {}
    if (ccBiz.premiumUsers != null) premiumUsers = Number(ccBiz.premiumUsers) || 0
    if (ccBiz.vipUsers != null) vipUsers = Number(ccBiz.vipUsers) || 0
    freeUsers = Math.max(0, totalUsers - premiumUsers - vipUsers)
    const paidSubscribers = premiumUsers + vipUsers

    const listingCountByOwner = {}
    allProperties.forEach((p) => {
      const ownerId = p.user ? String(p.user) : null
      if (ownerId) listingCountByOwner[ownerId] = (listingCountByOwner[ownerId] || 0) + 1
    })
    // Top sellers by property views inside the selected range (server-side real counts).
    const topSellers = (cc.rangeStats?.topSellers || []).map((r) => ({
      userId: r.userId,
      views: r.views || 0,
      count: listingCountByOwner[r.userId] ?? r.listings ?? 0,
      user: userById[r.userId] || { name: r.name, email: r.email, imgUrl: r.imgUrl },
      tier: tierByUser[r.userId] || null,
    }))

    const recent = [...allProperties]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 5)
      .map((p) => ({
        id: p._id,
        title: p.title || 'Untitled listing',
        city: [p.location?.address?.city, p.location?.address?.state].filter(Boolean).join(', '),
        image: p.images?.[p.mainPhotoIndex || 0],
        owner: userById[String(p.user)] || null,
        views: p.totalViews || 0,
        status: p.propertyStatus || 'pending',
        createdAt: p.createdAt,
      }))

    return {
      totalUsers,
      totalProperties,
      active,
      activeBuyBoxes: buyBoxUsers.length,
      withoutBuyBox,
      newUsersInRange,
      newPropsInRange,
      topSellers,
      recent,
      subscribers: { total: paidSubscribers, free: freeUsers, premium: premiumUsers, vip: vipUsers },
    }
  }, [allUsers, allProperties, usersData, propertiesData, cc.tierByUser, cc.business, cc.rangeStats, rangeParam])

  const pending = cc.pending || {}
  const health = cc.health || {}
  const mActivity = cc.marketplaceActivity || {}
  const business = cc.business || {}
  const exec = cc.executiveKpis || {}
  const alerts = cc.alerts || []
  const activity = cc.activity || []
  const notifications = cc.notifications || []
  const systemStatus = cc.systemStatus || []

  const rs = cc.rangeStats || null
  const rangeText = cc.range?.from
    ? `${fmtDay(cc.range.from)} – ${fmtDay(cc.range.to)}`
    : `${fmtDay(localRangeStart(rangeParam.key, rangeParam.from))} – ${fmtDay(rangeParam.key === 'custom' && rangeParam.to ? `${rangeParam.to}T00:00:00` : new Date())}`
  const rangeTag = rangeOpt.tag
  const newUsersR = rs?.newUsers ?? metrics.newUsersInRange
  const newListingsR = rs?.newListings ?? metrics.newPropsInRange
  const rangePhrase = datePreset === 'custom' ? `${rangeOpt.phrase} (${rangeText})` : rangeOpt.phrase

  const todayLabel = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2600)
  }

  const primary = [
    { tone: 'sky', icon: 'users', label: 'Total Users', value: metrics.totalUsers, sub: `${newUsersR.toLocaleString()} new ${rangePhrase}`, href: '/admin/users' },
    { tone: 'violet', icon: 'star', label: 'Subscribers', value: metrics.subscribers.total, sub: `${metrics.subscribers.free} Free · ${metrics.subscribers.premium} Premium · ${metrics.subscribers.vip} VIP`, href: '/admin/users?filter=subscribers' },
    { tone: 'amber', icon: 'home', label: 'Active Deals', value: metrics.active, sub: `${newListingsR.toLocaleString()} new ${rangePhrase}`, href: '/admin/properties?status=active' },
    { tone: 'emerald', icon: 'target', label: 'Active Buy Boxes', value: metrics.activeBuyBoxes, sub: 'Buyer criteria live', href: '/admin/buyboxes' },
    { tone: 'orange', icon: 'dollarCircle', label: 'Revenue (MTD)', value: moneyOrNA(business.revenueThisMonth), sub: business.revenueAvailable === false ? 'Stripe data unavailable' : 'Paid invoices this month', href: null, wide: true },
  ]

  const velocity = [
    { tone: 'cyan', icon: 'eye', label: `Properties Visited · ${rangeTag}`, value: rs?.propertyViews ?? mActivity.propertyViewsToday ?? 0, href: '/admin/views' },
    { tone: 'indigo', icon: 'heart', label: `Saved To Watchlist · ${rangeTag}`, value: rs?.watchlistSaves ?? mActivity.watchlistSavesToday ?? 0, href: '/admin/views' },
    { tone: 'rose', icon: 'msgCircle', label: `New Conversations · ${rangeTag}`, value: rs?.newConversations ?? mActivity.newConversationsToday ?? exec.newChatsToday ?? 0, href: '/admin/chats' },
    { tone: 'teal', icon: 'sparkles', label: `Properties Matched · ${rangeTag}`, value: rs?.buyBoxMatches ?? mActivity.buyBoxMatchesToday ?? exec.buyBoxMatchesToday ?? 0, href: '/admin/views' },
    { tone: 'lime', icon: 'userPlus', label: `New Users · ${rangeTag}`, value: newUsersR, href: '/admin/users', wide: true },
  ]

  const insights = [
    { icon: 'eye', tone: 'sky', label: 'Property Views', sub: 'Across all active listings', value: rs?.propertyViews ?? mActivity.propertyViewsToday ?? 0, href: '/admin/views' },
    { icon: 'heart', tone: 'rose', label: 'Saved To Watchlist', sub: 'Buyers tracking properties', value: rs?.watchlistSaves ?? mActivity.watchlistSavesToday ?? 0, href: '/admin/views' },
    { icon: 'message', tone: 'indigo', label: 'Messages Sent', sub: 'Buyer and seller replies', value: rs?.messagesSent ?? mActivity.messagesSentToday ?? 0, href: '/admin/chats' },
    { icon: 'tag', tone: 'amber', label: 'Offers Submitted', sub: 'Waiting on seller response', value: rs?.offersSubmitted ?? mActivity.offersSubmittedToday ?? 0, href: '/admin/views' },
    { icon: 'userCheck', tone: 'emerald', label: 'Contact Requests', sub: 'New buyer leads captured', value: rs?.contactRequests ?? mActivity.contactRequestsToday ?? 0, href: '/admin/views' },
  ]

  const queue = [
    { tone: 'amber', label: 'Properties waiting approval', value: pending.waitingApproval ?? 0, href: '/admin/pending?type=approval' },
    { tone: 'rose', label: 'Properties missing photos', value: pending.missingPhotos ?? 0, href: '/admin/pending?type=photos' },
    { tone: 'orange', label: 'Users without Buy Box', value: pending.usersWithoutBuyBox ?? metrics.withoutBuyBox, href: '/admin/pending?type=buybox' },
    { tone: 'sky', label: 'Failed Email Campaigns', value: pending.failedEmailCampaigns ?? 0, href: '/admin/pending?type=email' },
    { tone: 'violet', label: 'Failed SMS Campaigns', value: pending.failedSmsCampaigns ?? 0, href: '/admin/pending?type=sms' },
    { tone: 'emerald', label: 'Pending Support Messages', value: pending.pendingSupportMessages ?? 0, href: '/admin/pending?type=support' },
  ]

  const todayKpis = [
    { label: 'Revenue Today', value: moneyOrNA(exec.revenueToday) },
    { label: 'Active Users Today', value: exec.activeUsersToday ?? 0 },
    { label: 'New Listings Today', value: exec.newListingsToday ?? health.newListingsToday ?? 0 },
    { label: 'Pending Approvals', value: exec.pendingApprovals ?? pending.waitingApproval ?? 0 },
    { label: 'New Chats Today', value: exec.newChatsToday ?? 0 },
    { label: 'Buy Box Matches', value: exec.buyBoxMatchesToday ?? 0 },
    { label: 'New Leads Today', value: exec.newLeadsToday ?? 0 },
    { label: 'Offers Submitted', value: exec.offersSubmittedToday ?? 0 },
  ]

  const onlineCount = systemStatus.filter((s) => String(s.status || s.state || '').toLowerCase() === 'online' || s.ok === true).length
  const totalServices = systemStatus.length || 0

  return (
    <div className="ds">
      <header className="ds-head">
        <div>
          <h1>Dashboard</h1>
          <p>Welcome back, here&apos;s what&apos;s happening across OffMarket Deals.</p>
        </div>
        <div className="ds-head-actions">
          <label className="ds-date" title={rangeText}>
            <Icon name="calendar" size={14} />
            <select
              aria-label="Date range"
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value)}
            >
              {RANGE_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
            <Icon name="chevron" size={14} />
          </label>
          {datePreset === 'custom' ? (
            <span className="ds-date-custom">
              <input type="date" aria-label="From date" value={customFrom} max={customTo || undefined} onChange={(e) => setCustomFrom(e.target.value)} />
              <i>–</i>
              <input type="date" aria-label="To date" value={customTo} min={customFrom || undefined} max={isoDay(new Date())} onChange={(e) => setCustomTo(e.target.value)} />
            </span>
          ) : null}
          <button
            type="button"
            className="ds-btn ghost"
            onClick={() => {
              const lines = [
                ['Metric', 'Value'],
                ['Date range', rangeText],
                ['Total users', String(metrics.totalUsers ?? '')],
                ['New users in range', String(newUsersR)],
                ['Active deals', String(metrics.active ?? '')],
                ['New listings in range', String(newListingsR)],
                ['Active buy boxes', String(metrics.activeBuyBoxes ?? '')],
                ['Property views in range', String(rs?.propertyViews ?? '')],
                ['Watchlist saves in range', String(rs?.watchlistSaves ?? '')],
                ['New conversations in range', String(rs?.newConversations ?? '')],
                ['Offers submitted in range', String(rs?.offersSubmitted ?? '')],
                ['New chats today', String(exec.newChatsToday ?? mActivity.newConversationsToday ?? '')],
                ['Exported at', new Date().toISOString()],
              ].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
              const blob = new Blob([lines], { type: 'text/csv;charset=utf-8' })
              const a = document.createElement('a')
              a.href = URL.createObjectURL(blob)
              a.download = `dashboard-${new Date().toISOString().slice(0, 10)}.csv`
              a.click()
              URL.revokeObjectURL(a.href)
              showToast('Exported live dashboard metrics to CSV')
            }}
          >
            <Icon name="download" size={14} /> Export Data
          </button>
          <button
            type="button"
            className="ds-btn gold"
            onClick={() => navigate('/admin/properties')}
          >
            <Icon name="plus" size={14} /> View Listings
          </button>
          <button
            type="button"
            className="ds-icon-btn"
            aria-label="Notifications"
            onClick={() => document.getElementById('ds-notifications')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          >
            <Icon name="bell" size={16} />
            {notifications.length > 0 ? <i>{notifications.length}</i> : null}
          </button>
        </div>
      </header>

      <section className="ds-kpi-wrap" aria-label="Core Marketplace KPIs">
        <div className="ds-kpi-grid">
          {primary.map((s) => (
            <Kpi key={s.label} {...s} onClick={s.href ? () => navigate(s.href) : undefined} />
          ))}
        </div>
        <div className="ds-kpi-grid">
          {velocity.map((s) => (
            <Kpi key={s.label} {...s} compact onClick={s.href ? () => navigate(s.href) : undefined} />
          ))}
        </div>
      </section>

      <section className="ds-row focus" aria-label="Recent Listings, Marketplace Insights and Alerts">
        <article className="ds-card span-6">
          <div className="ds-card-head">
            <div>
              <h2>Recent Listings</h2>
              <p>Latest properties published on the marketplace</p>
            </div>
            <button type="button" className="ds-link" onClick={() => navigate('/admin/properties')}>View all →</button>
          </div>
          {metrics.recent.length > 0 ? (
            <div className="ds-listings">
              {metrics.recent.map((p) => (
                <button key={p.id} type="button" className="ds-listing-row" onClick={() => navigate(`/admin/properties/${p.id}/insights`)}>
                  <span className="ds-listing-main">
                    {p.image
                      ? <img src={p.image} alt="" className="ds-thumb" />
                      : <span className="ds-thumb ph"><Icon name="home" size={16} /></span>}
                    <span className="ds-listing-copy">
                      <strong>{p.title}</strong>
                      <em>{p.city || 'Location TBD'}</em>
                    </span>
                  </span>
                  <span className="ds-listing-meta">
                    <span className="ds-owner sm-only">
                      {p.owner?.imgUrl
                        ? <img src={p.owner.imgUrl} alt="" />
                        : <span className="ds-av">{(displayName(p.owner) || '?').charAt(0).toUpperCase()}</span>}
                      <em>{displayName(p.owner)}</em>
                    </span>
                    <span className="ds-views">{p.views.toLocaleString()}</span>
                    <span className="ds-when md-only">{timeAgo(p.createdAt)}</span>
                    <span className={`ds-pill ${statusTone(p.status)}`}>{p.status}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="ds-empty">
              <p>No listings yet</p>
              <span>Published properties will appear here</span>
            </div>
          )}
        </article>

        <article className="ds-card span-3">
          <div className="ds-card-head">
            <div>
              <h2>Marketplace Insights</h2>
              <p>{rangeOpt.title}</p>
            </div>
          </div>
          <div className="ds-insights">
            {insights.map((it) => (
              <button key={it.label} type="button" className="ds-ins-row" onClick={() => navigate(it.href)}>
                <span className="ds-ins-main">
                  <span className={`ds-ins-icon ic-${it.tone}`}><Icon name={it.icon} size={14} /></span>
                  <span className="ds-ins-copy">
                    <strong>{it.label}</strong>
                    <em>{it.sub}</em>
                  </span>
                </span>
                <span className="ds-ins-value">{Number(it.value).toLocaleString()}</span>
              </button>
            ))}
          </div>
        </article>

        <article className="ds-card span-3">
          <div className="ds-card-head">
            <div>
              <h2>Alerts</h2>
              <p>Needs attention</p>
            </div>
          </div>
          {alerts.length > 0 ? (
            <div className="ds-alerts">
              {alerts.map((a) => (
                <button key={a.id || a.text} type="button" className={`ds-alert ${a.severity || 'info'}`} onClick={() => a.href && navigate(a.href)}>
                  <span className="ds-alert-icon"><Icon name="alert" size={14} /></span>
                  <strong>{a.text}</strong>
                </button>
              ))}
            </div>
          ) : (
            <div className="ds-empty ok">
              <span className="ds-empty-icon"><Icon name="shield" size={20} /></span>
              <p>No active alerts</p>
              <span>Marketplace looks healthy</span>
            </div>
          )}
          <div className="ds-alerts-foot">All core services nominal</div>
        </article>
      </section>

      <section className="ds-row strip" aria-label="Pending Queue and Today's KPIs">
        <article className="ds-card span-6">
          <div className="ds-card-head">
            <div>
              <h2>Pending Queue</h2>
              <p>Items that need admin action</p>
            </div>
            <button type="button" className="ds-link" onClick={() => navigate('/admin/pending')}>Open queue →</button>
          </div>
          <div className="ds-queue">
            {queue.map((q) => (
              <button key={q.label} type="button" className={`ds-queue-tile q-${q.tone}`} onClick={() => navigate(q.href)}>
                <strong>{Number(q.value).toLocaleString()}</strong>
                <span>{q.label}</span>
              </button>
            ))}
          </div>
        </article>

        <article className="ds-card span-6">
          <div className="ds-card-head">
            <div>
              <h2>Today&apos;s KPIs</h2>
              <p>Live executive snapshot</p>
            </div>
            <span className="ds-chip">{todayLabel}</span>
          </div>
          <div className="ds-today">
            {todayKpis.map((k) => (
              <div key={k.label} className="ds-today-tile">
                <span>{k.label}</span>
                <strong>{typeof k.value === 'number' ? k.value.toLocaleString() : k.value}</strong>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="ds-row focus" aria-label="Top Sellers and Recent Activity">
        <article className="ds-card span-6">
          <div className="ds-card-head">
            <div>
              <h2>Top Sellers</h2>
              <p>{rangeOpt.title} · by property views</p>
            </div>
            <button type="button" className="ds-link" onClick={() => navigate('/admin/users')}>View all →</button>
          </div>
          {metrics.topSellers.length > 0 ? (
            <div className="ds-sellers">
              {metrics.topSellers.map((s) => {
                const badges = sellerBadges(s.user, s.tier)
                return (
                  <button key={s.userId} type="button" className="ds-seller-row" onClick={() => navigate(`/admin/users/${s.userId}`)}>
                    <span className="ds-seller-main">
                      {s.user?.imgUrl
                        ? <img src={s.user.imgUrl} alt="" className="ds-av lg" />
                        : <span className="ds-av lg">{(displayName(s.user) || '?').charAt(0).toUpperCase()}</span>}
                      <strong>{displayName(s.user)}</strong>
                      {badges[0] ? <em className={`ds-badge ${badges[0].tone}`}>{badges[0].label}</em> : null}
                    </span>
                    <span className="ds-seller-stats">
                      <span><i>Listings</i><b>{s.count}</b></span>
                      <span><i>Views</i><b>{s.views.toLocaleString()}</b></span>
                    </span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="ds-empty"><p>No seller views in this range</p><span>Seller rankings will appear here</span></div>
          )}
        </article>

        <article className="ds-card span-6">
          <div className="ds-card-head">
            <div>
              <h2>Recent Activity</h2>
              <p>Live marketplace events</p>
            </div>
            <button type="button" className="ds-link" onClick={() => navigate('/admin/views')}>View all →</button>
          </div>
          {activity.length > 0 ? (
            <div className="ds-activity">
              {activity.slice(0, 5).map((a) => (
                <button key={a.id || a.text} type="button" className="ds-activity-row" onClick={() => a.href && navigate(a.href)}>
                  <span className="ds-activity-copy">
                    <strong>{a.text}</strong>
                    {a.sub ? <em>{a.sub}</em> : null}
                  </span>
                  <span className="ds-when">{timeAgo(a.at)}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="ds-empty"><p>No marketplace activity yet</p><span>Events will stream in here</span></div>
          )}
        </article>
      </section>

      <section className="ds-row bottom" aria-label="Notifications and System Status" id="ds-notifications">
        <article className="ds-card span-5">
          <div className="ds-card-head tight">
            <span className="ds-card-title">Notifications</span>
            <button type="button" className="ds-link sm" onClick={() => showToast(notifications.length ? 'Opened all notifications' : 'No unread notifications')}>View all →</button>
          </div>
          <div className="ds-notifs">
            {notifications.length > 0 ? notifications.slice(0, 4).map((n) => (
              <button key={n.id || n.text} type="button" className={`ds-notif${n.tone === 'warn' || n.priority === 'high' ? ' warn' : ''}`} onClick={() => n.href && navigate(n.href)}>
                <span>{n.text || n.title}</span>
                <em>{timeAgo(n.at || n.createdAt)}</em>
              </button>
            )) : (
              <div className="ds-empty sm"><p>No notifications</p></div>
            )}
          </div>
        </article>

        <article className="ds-card span-7">
          <div className="ds-card-head tight">
            <span className="ds-card-title">System Status</span>
            <span className="ds-online">
              {totalServices > 0 ? `${onlineCount}/${totalServices} Services Online` : 'Services Online'}
            </span>
          </div>
          {systemStatus.length > 0 ? (
            <div className="ds-sys">
              {systemStatus.map((s) => {
                const label = s.name || s.label || s.service || 'Service'
                const st = s.status || s.state || (s.ok === false ? 'Offline' : 'Online')
                const ok = String(st).toLowerCase() === 'online' || s.ok === true
                return (
                  <div key={label} className={`ds-sys-tile${ok ? ' ok' : ' bad'}`}>
                    <span>{label}</span>
                    <em>{st}</em>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="ds-empty sm"><p>No system status reported</p></div>
          )}
        </article>
      </section>

      {toast ? (
        <div className="ds-toast" role="status" aria-live="polite">
          <span className="ds-toast-dot" />
          <span>{toast}</span>
        </div>
      ) : null}
    </div>
  )
}

export default Dashboard
