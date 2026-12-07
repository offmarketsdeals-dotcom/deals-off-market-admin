import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  useAdminUsers,
  useAdminProperties,
  useAdminPropertyInsights,
  useAdminControlCenter,
} from '../hooks/useAdminQueries'
import { EmailPerfLine, SmsPerfBar, StatusDoughnut } from '../components/Charts/Charts'
import './Dashboard.css'

const I = {
  users: <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />,
  star: <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />,
  briefcase: <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></>,
  target: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>,
  dollar: <><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></>,
  home: <path d="M3 9.5 12 3l9 6.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5z" />,
  eye: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  heart: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z" />,
  help: <><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  tag: <><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,
  bell: <><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></>,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><polyline points="22,6 12,13 2,6" /></>,
  message: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  arrow: <><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  ticket: <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z" />,
  userPlus: <><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="20" y1="8" x2="20" y2="14" /><line x1="23" y1="11" x2="17" y2="11" /></>,
  alert: <><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  x: <><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></>,
  trend: <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></>,
  activity: <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />,
}

const Icon = ({ name, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {I[name]}
  </svg>
)

const SAMPLE = {
  subscribers: { total: 2478, free: 183, premium: 41, vip: 12 },
  revenueMTD: 4890,
  revenueToday: 420,
  funnelExtras: { saved: 920, savedDelta: 10.9, questions: 214, questionsDelta: 23.3, offers: 37, offersDelta: 17.3, viewedDelta: -92.3 },
  topPropertyExtras: { watchlists: 18, questions: 7, offers: 3 },
  smsFallback: {
    deliveryRate: 94.3, failed: 136, optOuts: 45, remainingCredits: 8420,
    series: [560, 540, 610, 580, 640, 520, 560],
  },
  transactions: [
    { date: 'Jun 16, 2026', type: 'Subscription', desc: 'VIP Plan - Ajit Patel', amount: 297, status: 'Completed' },
    { date: 'Jun 16, 2026', type: 'Payment', desc: 'Property Deal - 123 Main St', amount: 6500, status: 'Completed' },
    { date: 'Jun 15, 2026', type: 'Subscription', desc: 'Premium Plan - John Smith', amount: 97, status: 'Completed' },
    { date: 'Jun 15, 2026', type: 'Payment', desc: 'Buy Box - Cleveland Investors', amount: 49, status: 'Completed' },
    { date: 'Jun 14, 2026', type: 'Subscription', desc: 'VIP Plan - Legacy Holdings', amount: 297, status: 'Completed' },
  ],
}

const daysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(0, 0, 0, 0)
  return d
}

const trend7d = (items) => {
  const start = daysAgo(7)
  const prevStart = daysAgo(14)
  let cur = 0
  let prev = 0
  items.forEach((it) => {
    if (!it.createdAt) return
    const d = new Date(it.createdAt)
    if (d >= start) cur++
    else if (d >= prevStart) prev++
  })
  if (prev === 0) return cur > 0 ? 100 : 0
  return Math.round(((cur - prev) / prev) * 1000) / 10
}

const timeAgo = (date) => {
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} mins ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hrs ago`
  return `${Math.floor(hrs / 24)} days ago`
}

const weekLabels = () => {
  const arr = []
  for (let i = 6; i >= 0; i--) {
    arr.push(daysAgo(i).toLocaleString('en-US', { month: 'short', day: 'numeric' }))
  }
  return arr
}

const money = (n) => (n == null ? '—' : `$${Number(n).toLocaleString()}`)

const sellerBadges = (user, tier) => {
  const badges = []
  if (tier === 'vip') badges.push({ label: 'VIP', tone: 'vip' })
  else if (tier === 'premium') badges.push({ label: 'Premium', tone: 'premium' })
  if (user?.phone || user?.googleId) badges.push({ label: 'Verified', tone: 'verified' })
  if (user?.buyBoxCompleted) badges.push({ label: 'Pro Investor', tone: 'pro' })
  return badges
}

/* ---------------- Presentational pieces ---------------- */

const StatCard = ({ tone, icon, label, value, delta, sub, href, onClick }) => {
  const clickable = Boolean(href || onClick)
  return (
    <button
      type="button"
      className={`ds-stat t-${tone}${clickable ? ' is-link' : ''}`}
      onClick={onClick}
      disabled={!clickable}
    >
      <span className="ds-stat-head">
        <span className="ds-stat-icon"><Icon name={icon} size={15} /></span>
        <span className="ds-stat-label">{label}</span>
      </span>
      <span className="ds-stat-value">{typeof value === 'number' ? value.toLocaleString() : value}</span>
      {sub && <span className="ds-stat-sub">{sub}</span>}
      {delta != null && (
        <span className={`ds-stat-delta ${delta >= 0 ? 'up' : 'down'}`}>
          {delta >= 0 ? '↑' : '↓'} {Math.abs(delta)}% vs last 7 days
        </span>
      )}
    </button>
  )
}

const Card = ({ title, note, action, children, className = '', id, flat = false }) => (
  <section className={`${flat ? 'ds-section' : 'ds-card'} ${className}`} id={id}>
    {(title || action) && (
      <div className={flat ? 'ds-section-head' : 'ds-card-head'}>
        <div>
          <h3>{title}</h3>
          {note && <p>{note}</p>}
        </div>
        {action}
      </div>
    )}
    <div className={flat ? 'ds-section-body' : 'ds-card-body'}>{children}</div>
  </section>
)

const Empty = ({ icon = 'image', title, sub }) => (
  <div className="ds-empty">
    <span className="ds-empty-icon"><Icon name={icon} size={20} /></span>
    <p>{title}</p>
    {sub && <span>{sub}</span>}
  </div>
)

const MiniList = ({ items, onNavigate }) => (
  <div className="ds-mini-list">
    {items.map((it) => (
      <button
        key={it.label}
        type="button"
        className={`ds-mini-row${it.href ? ' is-link' : ''}`}
        onClick={() => it.href && onNavigate(it.href)}
        disabled={!it.href}
      >
        <span className={`ds-mini-icon t-${it.tone}`}><Icon name={it.icon} size={14} /></span>
        <span className="ds-mini-copy">
          <strong>{it.label}</strong>
          {it.sub && <span>{it.sub}</span>}
        </span>
        <span className="ds-mini-value">{typeof it.value === 'number' ? it.value.toLocaleString() : it.value}</span>
      </button>
    ))}
  </div>
)

/** Flat metric grid — used by User Health / Buy Box */
const MetricGrid = ({ items, onNavigate, cols = 5 }) => (
  <div className={`ds-metrics cols-${cols}`}>
    {items.map((m) => (
      <button
        key={m.label}
        type="button"
        className={`ds-metric${m.href ? ' is-link' : ''}${m.tone ? ` t-${m.tone}` : ''}`}
        onClick={() => m.href && onNavigate(m.href)}
        disabled={!m.href}
      >
        <span className="ds-metric-label">
          {m.icon ? <Icon name={m.icon} size={13} /> : null}
          {m.label}
          {m.note ? <em>{m.note}</em> : null}
        </span>
        <strong className="ds-metric-value">
          {typeof m.value === 'number' ? m.value.toLocaleString() : m.value}
        </strong>
      </button>
    ))}
  </div>
)

/** Pending Queue — soft tinted action cards with icons */
const QueueCards = ({ items, onNavigate }) => (
  <div className="ds-queue">
    {items.map((p) => (
      <button
        key={p.label}
        type="button"
        className={`ds-queue-card t-${p.tone}`}
        onClick={() => p.href && onNavigate(p.href)}
      >
        <span className="ds-queue-icon"><Icon name={p.icon} size={16} /></span>
        <strong className="ds-queue-count">
          {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}
        </strong>
        <span className="ds-queue-label">{p.label}</span>
      </button>
    ))}
  </div>
)

/** Marketplace Health — pastel KPI tiles */
const HealthTiles = ({ items, onNavigate }) => (
  <div className="ds-health-tiles">
    {items.map((m) => (
      <button
        key={m.label}
        type="button"
        className={`ds-health-tile t-${m.tone || 'blue'}${m.href ? ' is-link' : ''}`}
        onClick={() => m.href && onNavigate(m.href)}
        disabled={!m.href}
      >
        <span className="ds-health-tile-label">
          {m.label}
          {m.note ? <em>{m.note}</em> : null}
        </span>
        <strong className="ds-health-tile-value">
          {typeof m.value === 'number' ? m.value.toLocaleString() : m.value}
        </strong>
      </button>
    ))}
  </div>
)

/** Business Metrics — financial ledger rows */
const BusinessLedger = ({ items, onNavigate }) => (
  <div className="ds-ledger">
    {items.map((m) => (
      <button
        key={m.label}
        type="button"
        className={`ds-ledger-row${m.href ? ' is-link' : ''}${String(m.value).startsWith('$') ? ' money' : ''}`}
        onClick={() => m.href && onNavigate(m.href)}
        disabled={!m.href}
      >
        <span className="ds-ledger-label">
          {m.label}
          {m.note ? <em>{m.note}</em> : null}
        </span>
        <strong className="ds-ledger-value">
          {typeof m.value === 'number' ? m.value.toLocaleString() : m.value}
        </strong>
      </button>
    ))}
  </div>
)

const LeaderBoard = ({ title, rows, valueLabel, onNavigate }) => (
  <div className="ds-board">
    <div className="ds-board-head">
      <h4>{title}</h4>
      <button type="button" className="ds-link sm" onClick={() => onNavigate('/admin/users')}>View all</button>
    </div>
    {rows?.length ? (
      <div className="ds-board-list">
        {rows.map((r, i) => (
          <button
            type="button"
            className="ds-board-row"
            key={`${title}-${r.userId || i}`}
            onClick={() => r.userId && onNavigate(`/admin/users/${r.userId}`)}
          >
            <span className={`ds-board-rank${i < 3 ? ' top' : ''}`}>{i + 1}</span>
            {r.imgUrl ? (
              <img src={r.imgUrl} alt="" />
            ) : (
              <span className="ds-avatar sm">{(r.name || '?').charAt(0).toUpperCase()}</span>
            )}
            <span className="ds-board-name">{r.name}</span>
            <span className="ds-board-value">{Number(r.value || 0).toLocaleString()}</span>
          </button>
        ))}
      </div>
    ) : (
      <Empty title="No rankings yet" sub={`${valueLabel} will appear here once available`} />
    )}
  </div>
)

const LEADER_TABS = [
  { id: 'all', label: 'All Leaderboards' },
  { id: 'sellers', label: 'Sellers' },
  { id: 'properties', label: 'Properties' },
  { id: 'buyers', label: 'Buyers' },
  { id: 'engagement', label: 'Engagement' },
  { id: 'buybox', label: 'Buy Box' },
]

/* ---------------- Page ---------------- */

const Dashboard = () => {
  const navigate = useNavigate()
  const [leaderTab, setLeaderTab] = useState('all')

  const { data: usersData } = useAdminUsers(1, 1000)
  const { data: propertiesData } = useAdminProperties(1, 1000)
  const { data: ccData } = useAdminControlCenter()
  const cc = ccData?.data || {}

  const allUsers = useMemo(() => usersData?.data || [], [usersData])
  const allProperties = useMemo(() => propertiesData?.data || [], [propertiesData])

  const metrics = useMemo(() => {
    const totalUsers = usersData?.meta?.count ?? allUsers.length
    const totalProperties = propertiesData?.meta?.count ?? allProperties.length
    const active = allProperties.filter((p) => p.propertyStatus === 'active').length
    const sold = allProperties.filter((p) => p.propertyStatus === 'sold').length
    const pendingProps = allProperties.filter((p) => p.propertyStatus === 'pending' || p.propertyStatus === 'waiting').length
    const totalViews = allProperties.reduce((s, p) => s + (p.totalViews || 0), 0)
    const buyBoxUsers = allUsers.filter((u) => u.buyBoxCompleted)
    const newBuyBoxThisWeek = buyBoxUsers.filter((u) => u.createdAt && new Date(u.createdAt) >= daysAgo(7)).length
    const withoutBuyBox = allUsers.filter((u) => !u.buyBoxCompleted).length
    const newUsersThisWeek = allUsers.filter((u) => u.createdAt && new Date(u.createdAt) >= daysAgo(7)).length
    const topProperty = [...allProperties].sort((a, b) => (b.totalViews || 0) - (a.totalViews || 0))[0] || null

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
    // Prefer control-center paid counts when present; free = remaining users
    const ccBiz = cc.business || {}
    if (ccBiz.premiumUsers != null) premiumUsers = Number(ccBiz.premiumUsers) || 0
    if (ccBiz.vipUsers != null) vipUsers = Number(ccBiz.vipUsers) || 0
    freeUsers = Math.max(0, totalUsers - premiumUsers - vipUsers)
    const paidSubscribers = premiumUsers + vipUsers

    const sellerMap = {}
    allProperties.forEach((p) => {
      const ownerId = p.user ? String(p.user) : null
      if (!ownerId) return
      if (!sellerMap[ownerId]) {
        sellerMap[ownerId] = {
          userId: ownerId,
          views: 0,
          count: 0,
          user: userById[ownerId] || null,
          tier: tierByUser[ownerId] || null,
        }
      }
      sellerMap[ownerId].views += p.totalViews || 0
      sellerMap[ownerId].count += 1
      if (!sellerMap[ownerId].tier && tierByUser[ownerId]) sellerMap[ownerId].tier = tierByUser[ownerId]
    })
    const topSellers = Object.values(sellerMap).sort((a, b) => b.views - a.views).slice(0, 5)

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
      totalUsers, usersTrend: trend7d(allUsers), totalProperties, active, sold, pendingProps, totalViews,
      activeBuyBoxes: buyBoxUsers.length, newBuyBoxThisWeek, withoutBuyBox, newUsersThisWeek,
      topProperty, topSellers, recent, propTrend: trend7d(allProperties),
      subscribers: {
        // Headline = paid (Premium + VIP); subline shows full Free · Premium · VIP split
        total: paidSubscribers,
        free: freeUsers,
        premium: premiumUsers,
        vip: vipUsers,
      },
    }
  }, [allUsers, allProperties, usersData, propertiesData, cc.tierByUser, cc.business])

  const topPropId = metrics.topProperty?._id
  const { data: topInsightsData } = useAdminPropertyInsights(topPropId)
  const topInsights = topInsightsData?.data?.stats

  const email = cc.email || {}
  const smsLive = cc.sms || {}
  const sms = {
    deliveryRate: smsLive.hasLogs ? smsLive.deliveryRate : SAMPLE.smsFallback.deliveryRate,
    failed: smsLive.hasLogs ? smsLive.failed : SAMPLE.smsFallback.failed,
    optOuts: smsLive.hasLogs ? smsLive.optOuts : SAMPLE.smsFallback.optOuts,
    remainingCredits: smsLive.remainingCredits ?? SAMPLE.smsFallback.remainingCredits,
    series: SAMPLE.smsFallback.series,
  }

  const emailSeriesLabels = weekLabels()
  const emailSeries = useMemo(() => {
    const byDay = {}
    ;(email.series || []).forEach((row) => { byDay[row._id] = row })
    const sent = []; const opened = []; const clicked = []
    for (let i = 6; i >= 0; i--) {
      const row = byDay[daysAgo(i).toISOString().slice(0, 10)] || {}
      sent.push(row.sent || 0); opened.push(row.opened || 0); clicked.push(row.clicked || 0)
    }
    if (!sent.some((n) => n > 0)) {
      return { sent: [12, 18, 9, 22, 15, 20, 14], opened: [4, 7, 3, 9, 5, 8, 6], clicked: [1, 2, 1, 3, 2, 2, 1] }
    }
    return { sent, opened, clicked }
  }, [email.series])

  const dateRange = `${daysAgo(6).toLocaleString('en-US', { month: 'short', day: 'numeric' })} – ${new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`

  const pending = cc.pending || {}
  const health = cc.health || {}
  const mActivity = cc.marketplaceActivity || {}
  const business = cc.business || {}
  const userHealth = cc.userHealth || {}
  const leaderboards = cc.leaderboards || {}
  const conversionFunnel = cc.conversionFunnel || {}
  const alerts = cc.alerts || []
  const exec = cc.executiveKpis || {}
  const activity = cc.activity || []
  const notifications = cc.notifications || []
  const systemStatus = cc.systemStatus || []

  /* ---- Primary stats ---- */
  const primaryStats = [
    { tone: 'blue', icon: 'users', label: 'Total Users', value: metrics.totalUsers, delta: metrics.usersTrend, href: '/admin/users' },
    {
      tone: 'purple',
      icon: 'star',
      label: 'Subscribers',
      value: metrics.subscribers.total,
      sub: `${metrics.subscribers.free} Free · ${metrics.subscribers.premium} Premium · ${metrics.subscribers.vip} VIP`,
      href: '/admin/users?filter=subscribers',
    },
    { tone: 'orange', icon: 'briefcase', label: 'Active Deals', value: metrics.active, delta: metrics.propTrend, href: '/admin/properties?status=active' },
    { tone: 'green', icon: 'target', label: 'Active Buy Boxes', value: metrics.activeBuyBoxes, delta: null, href: '/admin/users?buyBox=yes' },
    { tone: 'gold', icon: 'dollar', label: 'Revenue (MTD)', value: money(business.revenueThisMonth ?? SAMPLE.revenueMTD), delta: 9, href: '/admin/reports' },
  ]

  const todayStats = [
    { tone: 'teal', icon: 'eye', label: 'Properties Visited Today', value: mActivity.propertyViewsToday ?? 0, href: '/admin/views' },
    { tone: 'indigo', icon: 'heart', label: 'Saved To Watchlist', value: mActivity.watchlistSavesToday ?? 0, href: '/admin/views' },
    { tone: 'pink', icon: 'message', label: 'New Conversations', value: mActivity.newConversationsToday ?? exec.newChatsToday ?? 0, href: '/admin/chats' },
    { tone: 'blue', icon: 'target', label: 'Properties Matched', value: mActivity.buyBoxMatchesToday ?? exec.buyBoxMatchesToday ?? 0, href: '/admin/views' },
    { tone: 'green', icon: 'userPlus', label: 'New Users This Week', value: metrics.newUsersThisWeek, href: '/admin/users' },
  ]

  /* ---- Insight / alert lists ---- */
  const insightItems = [
    { icon: 'eye', tone: 'blue', label: 'Property Views Today', sub: 'Across all active listings', value: mActivity.propertyViewsToday ?? 0, href: '/admin/views' },
    { icon: 'heart', tone: 'pink', label: 'Saved To Watchlist', sub: 'Buyers tracking properties', value: mActivity.watchlistSavesToday ?? 0, href: '/admin/views' },
    { icon: 'message', tone: 'purple', label: 'Messages Sent Today', sub: 'Buyer and seller replies', value: mActivity.messagesSentToday ?? 0, href: '/admin/chats' },
    { icon: 'tag', tone: 'orange', label: 'Offers Submitted Today', sub: 'Waiting on seller response', value: mActivity.offersSubmittedToday ?? 0, href: '/admin/views' },
    { icon: 'userPlus', tone: 'green', label: 'Contact Requests', sub: 'New buyer leads captured', value: mActivity.contactRequestsToday ?? 0, href: '/admin/views' },
  ]

  const execItems = [
    { icon: 'dollar', tone: 'gold', label: 'Revenue Today', sub: 'Estimated', value: money(exec.revenueToday ?? SAMPLE.revenueToday), href: null },
    { icon: 'users', tone: 'blue', label: 'Active Users Today', sub: 'Signed in today', value: exec.activeUsersToday ?? 0, href: '/admin/users' },
    { icon: 'home', tone: 'teal', label: 'New Listings Today', sub: 'Published by sellers', value: exec.newListingsToday ?? health.newListingsToday ?? 0, href: '/admin/properties' },
    { icon: 'clock', tone: 'orange', label: 'Pending Approvals', sub: 'Awaiting admin review', value: exec.pendingApprovals ?? pending.waitingApproval ?? 0, href: '/admin/pending?type=approval' },
    { icon: 'message', tone: 'purple', label: 'New Chats Today', sub: 'Conversations started', value: exec.newChatsToday ?? 0, href: '/admin/chats' },
    { icon: 'target', tone: 'green', label: 'Buy Box Matches Today', sub: 'Matched to buyer criteria', value: exec.buyBoxMatchesToday ?? 0, href: '/admin/pending?type=buybox' },
    { icon: 'userPlus', tone: 'indigo', label: 'New Leads Today', sub: 'Captured across listings', value: exec.newLeadsToday ?? 0, href: '/admin/views' },
    { icon: 'tag', tone: 'pink', label: 'Offers Submitted Today', sub: 'Across all properties', value: exec.offersSubmittedToday ?? 0, href: '/admin/views' },
  ]

  const listingStats = [
    { label: 'New Users Today', value: health.newUsersToday ?? 0, href: '/admin/users', tone: 'blue' },
    { label: 'New Sellers Today', value: health.newSellersToday ?? 0, href: '/admin/users', tone: 'purple' },
    { label: 'New Buyers Today', value: health.newBuyersToday ?? 0, href: '/admin/users', tone: 'teal' },
    { label: 'New Listings Today', value: health.newListingsToday ?? 0, href: '/admin/properties', tone: 'green' },
    { label: 'Active Listings', value: health.activeListings ?? metrics.active ?? 0, href: '/admin/properties', tone: 'indigo' },
    { label: 'Pending Approval', value: health.listingsPendingApproval ?? 0, href: '/admin/pending?type=approval', tone: 'orange' },
    { label: 'Rejected Listings', value: health.rejectedListings ?? 0, href: '/admin/properties', note: 'soon', tone: 'red' },
    { label: 'Sold Listings', value: health.soldListings ?? metrics.sold ?? 0, href: '/admin/properties', tone: 'green' },
    { label: 'Expired Listings', value: health.expiredListings ?? 0, href: '/admin/properties', note: 'under contract', tone: 'gold' },
  ]

  const businessItems = [
    { label: 'Monthly Recurring Revenue', value: money(business.mrr ?? 0), href: '/admin/users', tone: 'gold' },
    { label: 'Revenue Today', value: money(business.revenueToday ?? SAMPLE.revenueToday), href: null, note: 'est.', tone: 'green' },
    { label: 'Revenue This Month', value: money(business.revenueThisMonth ?? SAMPLE.revenueMTD), href: null, note: 'est.', tone: 'blue' },
    { label: 'Active Subscriptions', value: business.activeSubscriptions ?? 0, href: '/admin/users', tone: 'purple' },
    { label: 'Renewals This Month', value: business.renewalsThisMonth ?? 0, href: '/admin/users', tone: 'teal' },
    { label: 'Failed Payments', value: business.failedPayments ?? 0, href: '/admin/users', tone: 'red' },
    { label: 'Trial Users', value: business.trialUsers ?? 0, href: '/admin/users', tone: 'orange' },
    { label: 'Free Users', value: metrics.subscribers.free, href: '/admin/users', tone: 'indigo' },
    { label: 'Premium Users', value: metrics.subscribers.premium, href: '/admin/users?filter=subscribers', tone: 'pink' },
    { label: 'VIP Users', value: metrics.subscribers.vip, href: '/admin/users?filter=subscribers', tone: 'gold' },
  ]

  const userHealthItems = [
    { label: 'Never Logged In', value: userHealth.neverLoggedIn ?? 0, href: '/admin/users' },
    { label: 'Without a Buy Box', value: userHealth.withoutBuyBox ?? metrics.withoutBuyBox ?? 0, href: '/admin/pending?type=buybox' },
    { label: 'Without Profile Photo', value: userHealth.withoutPhoto ?? 0, href: '/admin/users' },
    { label: 'Sellers Without Listings', value: userHealth.sellersWithoutActiveListings ?? 0, href: '/admin/users' },
    { label: 'Inactive 30+ Days', value: userHealth.inactive30d ?? 0, href: '/admin/users' },
  ]

  const buyBoxItems = [
    { label: 'Total Buy Boxes', value: metrics.activeBuyBoxes, href: '/admin/pending?type=buybox' },
    { label: 'Active Buy Boxes', value: metrics.activeBuyBoxes, href: '/admin/pending?type=buybox' },
    { label: 'New This Week', value: metrics.newBuyBoxThisWeek, href: '/admin/users' },
    { label: 'Properties Matched', value: metrics.active, href: '/admin/properties' },
  ]

  const funnel = [
    { label: 'Properties Posted', value: metrics.totalProperties, icon: 'home', delta: null, tone: 'blue', href: '/admin/properties' },
    { label: 'Properties Viewed', value: metrics.totalViews, icon: 'eye', delta: SAMPLE.funnelExtras.viewedDelta, tone: 'teal', href: '/admin/views' },
    { label: 'Properties Saved', value: SAMPLE.funnelExtras.saved, icon: 'heart', delta: SAMPLE.funnelExtras.savedDelta, tone: 'purple', href: '/admin/views' },
    { label: 'Questions Asked', value: SAMPLE.funnelExtras.questions, icon: 'help', delta: SAMPLE.funnelExtras.questionsDelta, tone: 'orange', href: '/admin/chats' },
    { label: 'Offers Submitted', value: SAMPLE.funnelExtras.offers, icon: 'tag', delta: SAMPLE.funnelExtras.offersDelta, tone: 'pink', href: '/admin/views' },
  ]

  const funnelStages = [
    { label: 'Listings', value: conversionFunnel.listings ?? metrics.totalProperties ?? 0 },
    { label: 'Views', value: conversionFunnel.views ?? metrics.totalViews ?? 0 },
    { label: 'Watchlist Saves', value: conversionFunnel.watchlistSaves ?? SAMPLE.funnelExtras.saved },
    { label: 'Conversations', value: conversionFunnel.conversations ?? 0 },
    { label: 'Offers', value: conversionFunnel.offers ?? SAMPLE.funnelExtras.offers },
    { label: 'Deals Closed', value: conversionFunnel.dealsClosed ?? metrics.sold ?? 0 },
  ]
  const funnelMax = Math.max(1, ...funnelStages.map((s) => s.value))

  const emailMetrics = [
    { label: 'Total Sent', value: (email.sent ?? 0).toLocaleString(), href: '/admin/email?metric=sent' },
    { label: 'Delivered', value: (email.delivered ?? 0).toLocaleString(), sub: `${email.deliveredPct ?? 0}%`, href: '/admin/email?metric=delivered' },
    { label: 'Open Rate', value: `${email.openRate ?? 0}%`, href: '/admin/email?metric=opened' },
    { label: 'Click Rate', value: `${email.clickRate ?? 0}%`, href: '/admin/email?metric=clicked' },
    { label: 'Bounce Rate', value: `${email.bounceRate ?? 0}%`, href: '/admin/email?metric=bounced' },
    { label: 'Spam Complaints', value: String(email.spamComplaints ?? 0), href: '/admin/email?metric=spam' },
    { label: 'Unsubscribes', value: (email.unsubscribes ?? 0).toLocaleString(), href: '/admin/email?metric=unsubscribed' },
  ]

  const smsMetrics = [
    { label: 'Delivery Rate', value: `${sms.deliveryRate}%`, href: '/admin/sms?metric=delivered' },
    { label: 'Failed', value: sms.failed, href: '/admin/sms?metric=failed' },
    { label: 'Opt-Outs', value: sms.optOuts, href: '/admin/sms?metric=optouts' },
    { label: 'Remaining Credits', value: Number(sms.remainingCredits).toLocaleString(), href: '/admin/sms?metric=credits' },
  ]

  const pendingQueue = [
    { tone: 'orange', icon: 'clock', label: 'Properties waiting for approval', value: pending.waitingApproval ?? 0, href: '/admin/pending?type=approval' },
    { tone: 'red', icon: 'image', label: 'Properties missing photos', value: pending.missingPhotos ?? 0, href: '/admin/pending?type=photos' },
    { tone: 'gold', icon: 'target', label: 'Users without Buy Box', value: pending.usersWithoutBuyBox ?? metrics.withoutBuyBox, href: '/admin/pending?type=buybox' },
    { tone: 'blue', icon: 'mail', label: 'Failed Email Campaigns', value: pending.failedEmailCampaigns ?? 0, href: '/admin/pending?type=email' },
    { tone: 'purple', icon: 'message', label: 'Failed SMS Campaigns', value: pending.failedSmsCampaigns ?? 0, href: '/admin/pending?type=sms' },
    { tone: 'green', icon: 'help', label: 'Pending Support Messages', value: pending.pendingSupportMessages ?? 0, href: '/admin/pending?type=support' },
  ]

  const quickActions = [
    { label: 'Create User', icon: 'userPlus', onClick: () => navigate('/admin/users') },
    { label: 'Create Seller', icon: 'briefcase', onClick: () => navigate('/admin/users') },
    { label: 'Approve Listings', icon: 'check', onClick: () => navigate('/admin/pending?type=approval') },
    { label: 'Run Email Blast', icon: 'mail', onClick: () => navigate('/admin/email?metric=sent') },
    { label: 'Run SMS Blast', icon: 'message', onClick: () => navigate('/admin/sms') },
    { label: 'Export Users', icon: 'download', onClick: () => navigate('/admin/users') },
    { label: 'Create Coupon', icon: 'ticket', onClick: () => navigate('/admin/users') },
    { label: 'Create Subscription', icon: 'star', onClick: () => navigate('/admin/users') },
  ]

  const boards = [
    { cat: 'sellers', title: 'Top Sellers', rows: leaderboards.topSellers, valueLabel: 'Total views' },
    { cat: 'properties', title: 'Most Property Views', rows: leaderboards.mostPropertyViews, valueLabel: 'Views' },
    { cat: 'sellers', title: 'Most Listings', rows: leaderboards.mostListings, valueLabel: 'Listings' },
    { cat: 'buyers', title: 'Most Buyer Leads', rows: leaderboards.mostBuyerLeads, valueLabel: 'Leads / offers' },
    { cat: 'sellers', title: 'Most Deals Closed', rows: leaderboards.mostDealsClosed, valueLabel: 'Sold deals' },
    { cat: 'buyers', title: 'Top Buyers', rows: leaderboards.topBuyers, valueLabel: 'Offers submitted' },
    { cat: 'buyers', title: 'Most Offers Submitted', rows: leaderboards.mostOffersSubmitted, valueLabel: 'Offers' },
    { cat: 'engagement', title: 'Most Messages', rows: leaderboards.mostMessages, valueLabel: 'Messages' },
    { cat: 'buybox', title: 'Most Buy Box Matches', rows: leaderboards.mostBuyBoxMatches, valueLabel: 'Matches' },
  ]
  const visibleBoards = leaderTab === 'all' ? boards : boards.filter((b) => b.cat === leaderTab)

  const topProp = metrics.topProperty
  const topPropImg = topProp?.images?.[topProp?.mainPhotoIndex || 0]
  const goTopProp = (tab) => {
    if (!topProp?._id) return
    navigate(`/admin/properties/${topProp._id}/insights${tab ? `?tab=${tab}` : ''}`)
  }

  const soldPct = metrics.totalProperties > 0 ? Math.round(((metrics.sold || 0) / metrics.totalProperties) * 100) : 0
  const notifCount = notifications.length || 0

  return (
    <div className="ds">
      {/* ---------- Page header ---------- */}
      <header className="ds-head">
        <div>
          <h2>Dashboard</h2>
          <p>Welcome back, here&apos;s what&apos;s happening across OffMarket Deals.</p>
        </div>
        <div className="ds-head-actions">
          <span className="ds-date"><Icon name="calendar" size={14} />{dateRange}</span>
          <button type="button" className="ds-btn ghost" onClick={() => navigate('/admin/users')}>
            <Icon name="download" size={14} /> Export Data
          </button>
          <button type="button" className="ds-btn primary" onClick={() => navigate('/admin/properties')}>
            <Icon name="plus" size={14} /> Add Listing
          </button>
          <button
            type="button"
            className="ds-icon-btn"
            onClick={() => document.getElementById('ds-notifications')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            aria-label="Notifications"
          >
            <Icon name="bell" size={16} />
            {notifCount > 0 && <i>{notifCount}</i>}
          </button>
        </div>
      </header>

      {/* ---------- Primary stats ---------- */}
      <div className="ds-stat-grid">
        {primaryStats.map((s) => (
          <StatCard key={s.label} {...s} onClick={() => navigate(s.href)} />
        ))}
      </div>

      <div className="ds-stat-grid">
        {todayStats.map((s) => (
          <StatCard key={s.label} {...s} onClick={() => navigate(s.href)} />
        ))}
      </div>

      {/* ---------- Recent listings + insights + alerts ---------- */}
      <div className="ds-grid cols-3-1-1">
        <Card
          title="Recent Listings"
          note="Latest properties published on the marketplace"
          action={<button type="button" className="ds-link" onClick={() => navigate('/admin/properties')}>View all <Icon name="arrow" size={13} /></button>}
        >
          {metrics.recent.length > 0 ? (
            <div className="ds-table listings">
              <div className="ds-tr ds-th">
                <span>Property</span>
                <span>Seller</span>
                <span>Views</span>
                <span>Published</span>
                <span>Status</span>
              </div>
              {metrics.recent.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="ds-tr ds-row"
                  onClick={() => navigate(`/admin/properties/${p.id}/insights`)}
                >
                  <span className="ds-prop">
                    {p.image
                      ? <img src={p.image} alt="" />
                      : <span className="ds-prop-ph"><Icon name="home" size={16} /></span>}
                    <span className="ds-prop-copy">
                      <strong>{p.title}</strong>
                      <em>{p.city || 'Location TBD'}</em>
                    </span>
                  </span>
                  <span className="ds-owner">
                    {p.owner?.imgUrl
                      ? <img src={p.owner.imgUrl} alt="" />
                      : <span className="ds-avatar sm">{(p.owner?.name || '?').charAt(0).toUpperCase()}</span>}
                    <em>{p.owner?.name || p.owner?.email || 'Unknown'}</em>
                  </span>
                  <span className="ds-num">{p.views.toLocaleString()}</span>
                  <span className="ds-muted">{p.createdAt ? timeAgo(p.createdAt) : '—'}</span>
                  <span>
                    <em className={`ds-pill ${p.status === 'active' ? 'green' : p.status === 'sold' ? 'blue' : 'orange'}`}>
                      {p.status}
                    </em>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Empty icon="home" title="No listings yet" sub="Published properties will appear here" />
          )}
        </Card>

        <Card title="Marketplace Insights" note="Today">
          <MiniList items={insightItems} onNavigate={navigate} />
        </Card>

        <Card title="Alerts" note="Needs attention">
          {alerts.length > 0 ? (
            <div className="ds-alerts">
              {alerts.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`ds-alert ${a.severity || 'info'}`}
                  onClick={() => a.href && navigate(a.href)}
                >
                  <span className="ds-alert-icon"><Icon name="alert" size={14} /></span>
                  <span className="ds-alert-copy">
                    <strong>{a.text}</strong>
                    {a.sample && <em>sample data</em>}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Empty icon="check" title="No active alerts" sub="Marketplace looks healthy" />
          )}
        </Card>
      </div>

      {/* ---------- Today's KPIs ---------- */}
      <Card title="Today's KPIs" note="Live executive snapshot">
        <MiniList items={execItems} onNavigate={navigate} />
      </Card>

      {/* ---------- Transactions + Top Sellers ---------- */}
      <div className="ds-grid cols-2-1">
        <Card
          title="Transactions"
          note="This is a list of latest transactions"
          action={<button type="button" className="ds-link">View all <Icon name="arrow" size={13} /></button>}
        >
          <div className="ds-table tx">
            <div className="ds-tr ds-th">
              <span>Transaction</span>
              <span>Date &amp; Time</span>
              <span>Amount</span>
              <span>Status</span>
            </div>
            {SAMPLE.transactions.map((t, i) => (
              <div className="ds-tr ds-row static" key={i}>
                <span className="ds-tx-desc">
                  <strong>{t.desc}</strong>
                  <em>{t.type}</em>
                </span>
                <span className="ds-muted">{t.date}</span>
                <span className="ds-num strong">${t.amount.toLocaleString()}</span>
                <span><em className="ds-pill green">{t.status}</em></span>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="Top Sellers"
          note="This month"
          action={<button type="button" className="ds-link" onClick={() => navigate('/admin/users')}>View all <Icon name="arrow" size={13} /></button>}
        >
          {metrics.topSellers.length > 0 ? (
            <div className="ds-table sellers">
              <div className="ds-tr ds-th">
                <span>Seller</span>
                <span>Listings</span>
                <span>Total Views</span>
              </div>
              {metrics.topSellers.map((s) => {
                const badges = sellerBadges(s.user, s.tier)
                return (
                  <button
                    key={s.userId}
                    type="button"
                    className="ds-tr ds-row"
                    onClick={() => navigate(`/admin/users/${s.userId}`)}
                  >
                    <span className="ds-owner">
                      {s.user?.imgUrl
                        ? <img src={s.user.imgUrl} alt="" />
                        : <span className="ds-avatar">{(s.user?.name || s.user?.email || '?').charAt(0).toUpperCase()}</span>}
                      <span className="ds-owner-copy">
                        <strong>{s.user?.name || s.user?.email || 'Unknown seller'}</strong>
                        {badges.length > 0 && (
                          <span className="ds-badges">
                            {badges.slice(0, 2).map((b) => <em key={b.label} className={b.tone}>{b.label}</em>)}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="ds-num">{s.count}</span>
                    <span className="ds-num strong">{s.views.toLocaleString()}</span>
                  </button>
                )
              })}
            </div>
          ) : (
            <Empty icon="users" title="No sellers yet" sub="Seller rankings will appear here" />
          )}
        </Card>
      </div>

      {/* ---------- Activity + health + score ---------- */}
      <div className="ds-grid cols-2-1-1">
        <Card
          title="Recent Activity Feed"
          note="Live marketplace events"
          action={<button type="button" className="ds-link" onClick={() => navigate('/admin/views')}>View all <Icon name="arrow" size={13} /></button>}
        >
          {activity.length > 0 ? (
            <div className="ds-feed">
              {activity.slice(0, 10).map((a) => (
                <button key={a.id} type="button" className="ds-feed-row" onClick={() => a.href && navigate(a.href)}>
                  <span className={`ds-mini-icon t-${a.tone === 'gold' ? 'gold' : 'green'}`}>
                    <Icon name={a.tone === 'gold' ? 'mail' : 'home'} size={13} />
                  </span>
                  <span className="ds-feed-copy">
                    <strong>{a.text}</strong>
                    {a.sub && <em>{a.sub}</em>}
                  </span>
                  <span className="ds-feed-time">{timeAgo(a.at)}</span>
                </button>
              ))}
            </div>
          ) : (
            <Empty icon="activity" title="No marketplace activity yet" sub="Events will stream in here" />
          )}
        </Card>

        <Card title="Marketplace Health" note="Live totals">
          <div className="ds-health">
            {[
              { tone: 'blue', icon: 'home', label: 'Total Listings', value: metrics.totalProperties },
              { tone: 'green', icon: 'check', label: 'Active Listings', value: metrics.active },
              { tone: 'orange', icon: 'clock', label: 'Pending Listings', value: metrics.pendingProps },
              { tone: 'purple', icon: 'users', label: 'Total Users', value: metrics.totalUsers },
            ].map((h) => (
              <div className="ds-health-row" key={h.label}>
                <span className={`ds-mini-icon t-${h.tone}`}><Icon name={h.icon} size={14} /></span>
                <span className="ds-health-copy">
                  <strong>{Number(h.value).toLocaleString()}</strong>
                  <em>{h.label}</em>
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Marketplace Score" note="Sold conversion">
          <div className="ds-score">
            <div className="ds-ring" style={{ '--pct': `${soldPct}%` }}>
              <span>{soldPct}%</span>
              <em>Sold</em>
            </div>
            <div className="ds-score-rows">
              {userHealthItems.slice(0, 3).map((u) => (
                <button
                  key={u.label}
                  type="button"
                  className="ds-score-row"
                  onClick={() => u.href && navigate(u.href)}
                >
                  <span>{u.label}</span>
                  <strong>{Number(u.value).toLocaleString()}</strong>
                </button>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* ---------- Pending Queue — tinted action cards ---------- */}
      <Card
        flat
        title="Pending Queue"
        note="Items that need admin action"
        action={<button type="button" className="ds-link" onClick={() => navigate('/admin/pending')}>Open queue <Icon name="arrow" size={13} /></button>}
      >
        <QueueCards items={pendingQueue} onNavigate={navigate} />
      </Card>

      {/* ---------- Marketplace Health — pastel KPI tiles ---------- */}
      <Card flat title="Marketplace Health Breakdown" note="Today">
        <HealthTiles items={listingStats} onNavigate={navigate} />
      </Card>

      {/* ---------- Business Metrics — financial ledger ---------- */}
      <Card flat title="Business Metrics" note="Platform owner view">
        <BusinessLedger items={businessItems} onNavigate={navigate} />
      </Card>

      <Card flat title="User Health" note="Users that need attention">
        <div className="ds-user-health">
          {userHealthItems.map((u, i) => {
            const tones = ['red', 'orange', 'purple', 'blue', 'teal']
            const icons = ['clock', 'target', 'image', 'briefcase', 'alert']
            return (
              <button
                key={u.label}
                type="button"
                className={`ds-user-health-row t-${tones[i % tones.length]}${u.href ? ' is-link' : ''}`}
                onClick={() => u.href && navigate(u.href)}
                disabled={!u.href}
              >
                <span className="ds-user-health-icon">
                  <Icon name={icons[i % icons.length]} size={15} />
                </span>
                <span className="ds-user-health-copy">
                  <strong>{u.label}</strong>
                  <em>Needs follow-up</em>
                </span>
                <span className="ds-user-health-count">
                  {typeof u.value === 'number' ? u.value.toLocaleString() : u.value}
                </span>
              </button>
            )
          })}
        </div>
      </Card>

      {/* ---------- Quick actions ---------- */}
      <Card flat title="Quick Actions" note="Common admin tasks">
        <div className="ds-actions">
          {quickActions.map((q) => (
            <button type="button" key={q.label} onClick={q.onClick}>
              <span><Icon name={q.icon} size={14} /></span>
              {q.label}
            </button>
          ))}
        </div>
      </Card>

      {/* ---------- Funnels ---------- */}
      <div className="ds-grid cols-2-1">
        <Card title="Conversion Funnel" note="Where users drop off">
          <div className="ds-funnel">
            {funnelStages.map((stage, i) => {
              const prev = i > 0 ? funnelStages[i - 1].value : null
              const rate = prev > 0 ? Math.round((stage.value / prev) * 1000) / 10 : null
              return (
                <div key={stage.label} className="ds-funnel-row">
                  <div className="ds-funnel-meta">
                    <span>
                      {stage.label}
                      {rate != null && <em className={rate >= 100 ? 'hot' : rate < 40 ? 'cold' : ''}>{rate}%</em>}
                    </span>
                    <strong>{Number(stage.value).toLocaleString()}</strong>
                  </div>
                  <div className="ds-funnel-bar">
                    <i
                      className={i === funnelStages.length - 1 ? 'final' : ''}
                      style={{ width: `${Math.max(6, Math.round((stage.value / funnelMax) * 100))}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </Card>

        <Card title="Listing Status" note={`${metrics.totalProperties.toLocaleString()} total properties`}>
          <div className="ds-chart doughnut">
            <StatusDoughnut
              active={metrics.active || 0}
              sold={metrics.sold || 0}
              pending={metrics.pendingProps || Math.max(0, metrics.totalProperties - metrics.active - metrics.sold)}
            />
          </div>
        </Card>
      </div>

      <Card title="Marketplace Funnel" note="Engagement across the listing lifecycle">
        <div className="ds-stages">
          {funnel.map((f, i) => (
            <button type="button" className={`ds-stage t-${f.tone}`} key={f.label} onClick={() => f.href && navigate(f.href)}>
              <span className="ds-stage-head">
                <span className="ds-mini-icon"><Icon name={f.icon} size={14} /></span>
                <em>{String(i + 1).padStart(2, '0')}</em>
              </span>
              <span className="ds-stage-value">{f.value.toLocaleString()}</span>
              <span className="ds-stage-label">{f.label}</span>
              {f.delta != null && (
                <span className={`ds-stat-delta ${f.delta >= 0 ? 'up' : 'down'}`}>
                  {f.delta >= 0 ? '↑' : '↓'} {Math.abs(f.delta)}%
                </span>
              )}
            </button>
          ))}
        </div>
      </Card>

      {/* ---------- Buy box + top property ---------- */}
      <div className="ds-grid cols-1-2">
        <Card
          flat
          title="Buy Box Activity"
          note="Buyer criteria coverage"
          action={<button type="button" className="ds-link" onClick={() => navigate('/admin/pending?type=buybox')}>View all <Icon name="arrow" size={13} /></button>}
        >
          <MetricGrid
            cols={2}
            onNavigate={navigate}
            items={buyBoxItems.map((m, i) => ({
              ...m,
              tone: ['blue', 'green', 'gold', 'purple'][i % 4],
            }))}
          />
        </Card>

        <Card
          title="Top Performing Property"
          note="Highest views this week"
          action={topProp ? <button type="button" className="ds-link" onClick={() => goTopProp()}>Analytics <Icon name="arrow" size={13} /></button> : null}
        >
          {topProp ? (
            <div className="ds-feature">
              <button type="button" className="ds-feature-media" onClick={() => goTopProp('views')}>
                {topPropImg ? <img src={topPropImg} alt="" /> : <span><Icon name="home" size={26} /></span>}
              </button>
              <div className="ds-feature-copy">
                <button type="button" className="ds-feature-title" onClick={() => goTopProp()}>
                  {topProp.title || 'Untitled'}
                </button>
                <p>{[topProp.location?.address?.city, topProp.location?.address?.state].filter(Boolean).join(', ') || 'Location TBD'}</p>
                <div className="ds-feature-stats">
                  {[
                    { tone: 'blue', icon: 'eye', label: 'Views', value: topInsights?.totalViews ?? topProp.totalViews ?? 0, tab: 'views' },
                    { tone: 'pink', icon: 'heart', label: 'Saved', value: topInsights?.saves ?? SAMPLE.topPropertyExtras.watchlists, tab: 'saves' },
                    { tone: 'orange', icon: 'help', label: 'Questions', value: topInsights?.questions ?? SAMPLE.topPropertyExtras.questions, tab: 'questions' },
                    { tone: 'green', icon: 'tag', label: 'Offers', value: topInsights?.offers ?? SAMPLE.topPropertyExtras.offers, tab: 'offers' },
                  ].map((s) => (
                    <button type="button" key={s.label} className={`t-${s.tone}`} onClick={() => goTopProp(s.tab)}>
                      <span className="ds-mini-icon"><Icon name={s.icon} size={13} /></span>
                      <b>{Number(s.value).toLocaleString()}</b>
                      <em>{s.label}</em>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <Empty icon="home" title="No properties yet" sub="Top performer will appear here" />
          )}
        </Card>
      </div>

      {/* ---------- Email + SMS ---------- */}
      <Card
        title="Email Performance"
        note="Last 7 days"
        action={<button type="button" className="ds-link" onClick={() => navigate('/admin/email')}>Full report <Icon name="arrow" size={13} /></button>}
      >
        <div className="ds-metrics-row seven">
          {emailMetrics.map((m) => (
            <button key={m.label} type="button" onClick={() => navigate(m.href)}>
              <strong>{m.value}</strong>
              <span>{m.label}</span>
              {m.sub && <em>{m.sub}</em>}
            </button>
          ))}
        </div>
        <div className="ds-chart tall">
          <EmailPerfLine labels={emailSeriesLabels} sent={emailSeries.sent} opened={emailSeries.opened} clicked={emailSeries.clicked} />
        </div>
      </Card>

      <Card
        title="SMS Performance"
        note="Last 7 days"
        action={<button type="button" className="ds-link" onClick={() => navigate('/admin/sms')}>Logs <Icon name="arrow" size={13} /></button>}
      >
        <div className="ds-metrics-row">
          {smsMetrics.map((m) => (
            <button key={m.label} type="button" onClick={() => navigate(m.href)}>
              <strong>{typeof m.value === 'number' ? m.value.toLocaleString() : m.value}</strong>
              <span>{m.label}</span>
            </button>
          ))}
        </div>
        <div className="ds-chart">
          <SmsPerfBar labels={emailSeriesLabels} delivered={sms.series} />
        </div>
      </Card>

      {/* ---------- Leaderboards ---------- */}
      <Card title="Leaderboards" note="Marketplace rankings">
        <div className="ds-tabs">
          {LEADER_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={leaderTab === t.id ? 'active' : ''}
              onClick={() => setLeaderTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="ds-boards">
          {visibleBoards.map((b) => (
            <LeaderBoard key={b.title} title={b.title} rows={b.rows} valueLabel={b.valueLabel} onNavigate={navigate} />
          ))}
        </div>
      </Card>

      {/* ---------- Notifications + system ---------- */}
      <div className="ds-grid cols-2-1">
        <Card
          title="Notifications"
          note="Alerts and updates"
          id="ds-notifications"
          action={<button type="button" className="ds-link" onClick={() => navigate('/admin/pending')}>View all <Icon name="arrow" size={13} /></button>}
        >
          {notifications.length > 0 ? (
            <div className="ds-feed">
              {notifications.map((n) => (
                <button key={n.id} type="button" className="ds-feed-row" onClick={() => n.href && navigate(n.href)}>
                  <span className="ds-mini-icon t-gold"><Icon name="bell" size={13} /></span>
                  <span className="ds-feed-copy"><strong>{n.text}</strong></span>
                  <span className="ds-feed-time">{n.at ? timeAgo(n.at) : ''}</span>
                </button>
              ))}
            </div>
          ) : (
            <Empty icon="bell" title="No notifications right now" sub="You're all caught up" />
          )}
        </Card>

        <Card title="System Status" note="Service health">
          {systemStatus.length > 0 ? (
            <div className="ds-system">
              {systemStatus.map((s) => (
                <div key={s.key} className="ds-system-row">
                  <span className={`ds-pulse ${s.ok ? 'ok' : 'bad'}`} />
                  <span className="ds-system-label">{s.label}</span>
                  <em className={`ds-pill ${s.ok ? 'green' : 'red'}`}>{s.ok ? 'Online' : 'Check'}</em>
                </div>
              ))}
            </div>
          ) : (
            <Empty icon="alert" title="Status unavailable" />
          )}
        </Card>
      </div>
    </div>
  )
}

export default Dashboard
