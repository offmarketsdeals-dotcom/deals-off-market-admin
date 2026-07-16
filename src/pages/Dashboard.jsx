import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  useAdminUsers,
  useAdminProperties,
  useAdminPropertyInsights,
  useAdminControlCenter,
} from '../hooks/useAdminQueries'
import { EmailPerfLine, SmsPerfBar, StatusDoughnut } from '../components/Charts/Charts'
import './Dashboard.css'

/* ------------------------------------------------------------------ */
/* Inline icon set (feather-style)                                     */
/* ------------------------------------------------------------------ */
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
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><polyline points="22,6 12,13 2,6" /></>,
  message: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  arrowRight: <><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></>,
  fileText: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></>,
  userPlus: <><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="20" y1="8" x2="20" y2="14" /><line x1="23" y1="11" x2="17" y2="11" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  ticket: <><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z" /></>,
  activity: <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />,
}

const Icon = ({ name, size = 20 }) => (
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

const money = (n) => (n == null ? '—' : `$${Number(n).toLocaleString()}`)

const ExecutiveKpiStrip = ({ items, onNavigate }) => (
  <div className="exec-kpi-bar">
    <div className="exec-kpi-bar-inner">
      {items.map((m, i) => {
        const isFeatured = i === 0
        const isMoney = String(m.value).startsWith('$')
        return (
          <div key={m.label} className="exec-kpi-cell-wrap">
            {i > 0 && <div className="exec-kpi-divider" aria-hidden />}
            <div
              className={`exec-kpi-cell${isFeatured ? ' featured' : ''}${m.href ? ' clickable' : ''}${isMoney ? ' money' : ''}`}
              role={m.href ? 'button' : undefined}
              tabIndex={m.href ? 0 : undefined}
              onClick={m.href ? () => onNavigate(m.href) : undefined}
              onKeyDown={m.href ? (e) => { if (e.key === 'Enter') onNavigate(m.href) } : undefined}
            >
              {isFeatured && <span className="exec-kpi-badge">Today</span>}
              <span className="exec-kpi-label">{m.label}</span>
              <span className="exec-kpi-value">
                {typeof m.value === 'number' ? m.value.toLocaleString() : m.value}
              </span>
              {m.note && <span className="exec-kpi-note">{m.note}</span>}
            </div>
          </div>
        )
      })}
    </div>
  </div>
)

const MetricGrid = ({ items, onNavigate, variant = 'default' }) => {
  const toNum = (v) => {
    if (typeof v === 'number') return v
    const n = Number(String(v || '').replace(/[^0-9.-]/g, ''))
    return Number.isFinite(n) ? n : 0
  }
  const nums = items.map((m) => Math.max(0, toNum(m.value)))
  const max = Math.max(1, ...nums)

  const variantClasses = variant
    .split(' ')
    .map((v) => v.trim())
    .filter(Boolean)
    .join(' ')

  return (
    <div className={`stat-rail ${variantClasses}`}>
      {items.map((m, i) => {
        const pct = Math.max(8, Math.min(100, Math.round((nums[i] / max) * 100)))
        return (
          <div
            key={m.label}
            className={`stat-rail-item${m.href ? ' clickable' : ''}${String(m.value).startsWith('$') ? ' money' : ''}`}
            role={m.href ? 'button' : undefined}
            tabIndex={m.href ? 0 : undefined}
            onClick={m.href ? () => onNavigate(m.href) : undefined}
            onKeyDown={m.href ? (e) => { if (e.key === 'Enter') onNavigate(m.href) } : undefined}
            style={{ '--i': i, '--pct': `${pct}%` }}
          >
            <span className="stat-rail-index">#{String(i + 1).padStart(2, '0')}</span>
            <span className="stat-rail-label">{m.label}</span>
            <span className="stat-rail-value">
              {typeof m.value === 'number' ? m.value.toLocaleString() : m.value}
            </span>
            {m.note && <span className="stat-rail-note">{m.note}</span>}
            <span className="stat-rail-spark" aria-hidden />
            <span className="stat-rail-line" aria-hidden />
          </div>
        )
      })}
    </div>
  )
}

const LeaderBoard = ({ title, rows, valueLabel, onNavigate }) => (
  <div className="leader-card">
    <div className="leader-card-head">{title}</div>
    <div className="leader-list">
      {rows?.length ? rows.map((r, i) => (
        <button
          type="button"
          className="leader-row"
          key={`${title}-${r.userId || i}`}
          onClick={() => r.userId && onNavigate(`/admin/users/${r.userId}`)}
        >
          <span className="leader-rank">{i + 1}</span>
          {r.imgUrl ? (
            <img className="seller-avatar" src={r.imgUrl} alt="" />
          ) : (
            <div className="seller-avatar">{(r.name || '?').charAt(0).toUpperCase()}</div>
          )}
          <div className="leader-copy">
            <div className="seller-name">{r.name}</div>
            <div className="seller-sub">{valueLabel}</div>
          </div>
          <strong className="leader-value">{Number(r.value || 0).toLocaleString()}</strong>
        </button>
      )) : <p className="no-data">No rankings yet</p>}
    </div>
  </div>
)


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
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hr ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

const weekLabels = () => {
  const arr = []
  for (let i = 6; i >= 0; i--) {
    const d = daysAgo(i)
    arr.push(d.toLocaleString('en-US', { month: 'short', day: 'numeric' }))
  }
  return arr
}

const sellerBadges = (user, tier) => {
  const badges = []
  if (tier === 'vip') badges.push({ label: 'VIP', tone: 'vip' })
  else if (tier === 'premium') badges.push({ label: 'Premium', tone: 'premium' })
  if (user?.phone || user?.googleId) badges.push({ label: 'Verified', tone: 'verified' })
  if (user?.buyBoxCompleted) badges.push({ label: 'Professional Investor', tone: 'pro' })
  return badges
}

const Delta = ({ value }) => {
  if (value === null || value === undefined) return null
  const up = value >= 0
  return (
    <span className={`delta ${up ? 'up' : 'down'}`}>
      {up ? '▲' : '▼'} {Math.abs(value)}% <span className="delta-note">vs last 7 days</span>
    </span>
  )
}

const Panel = ({ title, note, action, children, className = '', id }) => (
  <section className={`panel ${className}`} id={id}>
    {(title || action) && (
      <div className="panel-head">
        <h3>
          {title} {note && <span className="panel-note">{note}</span>}
        </h3>
        {action}
      </div>
    )}
    <div className="panel-body">{children}</div>
  </section>
)

const Dashboard = () => {
  const navigate = useNavigate()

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

    const topProperty = [...allProperties].sort((a, b) => (b.totalViews || 0) - (a.totalViews || 0))[0] || null

    const userById = {}
    allUsers.forEach((u) => { userById[String(u._id)] = u })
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
          tier: cc.tierByUser?.[ownerId] || null,
        }
      }
      sellerMap[ownerId].views += p.totalViews || 0
      sellerMap[ownerId].count += 1
      if (!sellerMap[ownerId].tier && cc.tierByUser?.[ownerId]) {
        sellerMap[ownerId].tier = cc.tierByUser[ownerId]
      }
    })
    const topSellers = Object.values(sellerMap)
      .sort((a, b) => b.views - a.views)
      .slice(0, 5)

    return {
      totalUsers,
      usersTrend: trend7d(allUsers),
      totalProperties,
      active,
      sold,
      pendingProps,
      totalViews,
      activeBuyBoxes: buyBoxUsers.length,
      newBuyBoxThisWeek,
      withoutBuyBox,
      topProperty,
      topSellers,
      propTrend: trend7d(allProperties),
    }
  }, [allUsers, allProperties, usersData, propertiesData, cc.tierByUser])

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
    ;(email.series || []).forEach((row) => {
      byDay[row._id] = row
    })
    const sent = []
    const opened = []
    const clicked = []
    for (let i = 6; i >= 0; i--) {
      const d = daysAgo(i)
      const key = d.toISOString().slice(0, 10)
      const row = byDay[key] || {}
      sent.push(row.sent || 0)
      opened.push(row.opened || 0)
      clicked.push(row.clicked || 0)
    }
    const hasData = sent.some((n) => n > 0)
    if (!hasData) {
      return {
        sent: [12, 18, 9, 22, 15, 20, 14],
        opened: [4, 7, 3, 9, 5, 8, 6],
        clicked: [1, 2, 1, 3, 2, 2, 1],
      }
    }
    return { sent, opened, clicked }
  }, [email.series])

  const dateRange = `${daysAgo(6).toLocaleString('en-US', { month: 'short', day: 'numeric' })} – ${new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`

  const kpis = [
    { label: 'Total Users', value: metrics.totalUsers, icon: 'users', accent: 'gold', delta: metrics.usersTrend, href: '/admin/users' },
    { label: 'Active Deals', value: metrics.active, icon: 'briefcase', accent: 'success', delta: metrics.propTrend, href: '/admin/properties' },
    { label: 'Active Buy Boxes', value: metrics.activeBuyBoxes, icon: 'target', accent: 'info', delta: null, href: '/admin/pending?type=buybox' },
    { label: 'Revenue (MTD)', value: `$${SAMPLE.revenueMTD.toLocaleString()}`, icon: 'dollar', accent: 'navy', delta: 9, href: null },
  ]

  const funnel = [
    { label: 'Properties Posted', value: metrics.totalProperties, icon: 'home', delta: null, tone: 'gold', href: '/admin/properties' },
    { label: 'Properties Viewed', value: metrics.totalViews, icon: 'eye', delta: SAMPLE.funnelExtras.viewedDelta, tone: 'info', href: '/admin/views' },
    { label: 'Properties Saved', value: SAMPLE.funnelExtras.saved, icon: 'heart', delta: SAMPLE.funnelExtras.savedDelta, tone: 'purple', href: '/admin/views' },
    { label: 'Questions Asked', value: SAMPLE.funnelExtras.questions, icon: 'help', delta: SAMPLE.funnelExtras.questionsDelta, tone: 'warning', href: '/admin/chats' },
    { label: 'Offers Submitted', value: SAMPLE.funnelExtras.offers, icon: 'tag', delta: SAMPLE.funnelExtras.offersDelta, tone: 'danger', href: '/admin/views' },
  ]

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

  const pending = cc.pending || {}
  const pendingQueue = [
    { tone: 'orange', label: 'Properties waiting for approval', value: pending.waitingApproval ?? 0, href: '/admin/pending?type=approval' },
    { tone: 'red', label: 'Properties missing photos', value: pending.missingPhotos ?? 0, href: '/admin/pending?type=photos' },
    { tone: 'yellow', label: 'Users without Buy Box', value: pending.usersWithoutBuyBox ?? metrics.withoutBuyBox, href: '/admin/pending?type=buybox' },
    { tone: 'blue', label: 'Failed Email Campaigns', value: pending.failedEmailCampaigns ?? 0, href: '/admin/pending?type=email' },
    { tone: 'purple', label: 'Failed SMS Campaigns', value: pending.failedSmsCampaigns ?? 0, href: '/admin/pending?type=sms' },
    { tone: 'green', label: 'Pending Support Messages', value: pending.pendingSupportMessages ?? 0, href: '/admin/pending?type=support' },
  ]

  const activity = (cc.activity && cc.activity.length > 0)
    ? cc.activity
    : []

  const notifications = cc.notifications || []
  const systemStatus = cc.systemStatus || []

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

  const topProp = metrics.topProperty
  const topPropImg = topProp?.images?.[topProp?.mainPhotoIndex || 0]
  const goTopProp = (tab) => {
    if (!topProp?._id) return
    navigate(`/admin/properties/${topProp._id}/insights${tab ? `?tab=${tab}` : ''}`)
  }

  const endedPct = metrics.totalProperties > 0
    ? Math.round(((metrics.sold || 0) / metrics.totalProperties) * 100)
    : 0

  const health = cc.health || {}
  const mActivity = cc.marketplaceActivity || {}
  const business = cc.business || {}
  const userHealth = cc.userHealth || {}
  const leaderboards = cc.leaderboards || {}
  const conversionFunnel = cc.conversionFunnel || {}
  const alerts = cc.alerts || []
  const exec = cc.executiveKpis || {}

  const executiveItems = [
    { label: 'Revenue Today', value: money(exec.revenueToday ?? SAMPLE.revenueToday), href: null, note: 'est.' },
    { label: 'Active Users Today', value: exec.activeUsersToday ?? 0, href: '/admin/users' },
    { label: 'New Listings Today', value: exec.newListingsToday ?? health.newListingsToday ?? 0, href: '/admin/properties' },
    { label: 'Pending Approvals', value: exec.pendingApprovals ?? pending.waitingApproval ?? 0, href: '/admin/pending?type=approval' },
    { label: 'New Chats Today', value: exec.newChatsToday ?? 0, href: '/admin/chats' },
    { label: 'Buy Box Matches Today', value: exec.buyBoxMatchesToday ?? 0, href: '/admin/pending?type=buybox' },
    { label: 'New Leads Today', value: exec.newLeadsToday ?? 0, href: '/admin/views' },
    { label: 'Offers Submitted Today', value: exec.offersSubmittedToday ?? 0, href: '/admin/views' },
  ]

  const healthItems = [
    { label: 'New Users Today', value: health.newUsersToday ?? 0, href: '/admin/users' },
    { label: 'New Sellers Today', value: health.newSellersToday ?? 0, href: '/admin/users' },
    { label: 'New Buyers Today', value: health.newBuyersToday ?? 0, href: '/admin/users' },
    { label: 'New Listings Today', value: health.newListingsToday ?? 0, href: '/admin/properties' },
    { label: 'Active Listings', value: health.activeListings ?? metrics.active ?? 0, href: '/admin/properties' },
    { label: 'Listings Pending Approval', value: health.listingsPendingApproval ?? 0, href: '/admin/pending?type=approval' },
    { label: 'Rejected Listings', value: health.rejectedListings ?? 0, href: '/admin/properties', note: 'soon' },
    { label: 'Sold Listings', value: health.soldListings ?? metrics.sold ?? 0, href: '/admin/properties' },
    { label: 'Expired Listings', value: health.expiredListings ?? 0, href: '/admin/properties', note: 'under contract' },
  ]

  const activityItems = [
    { label: 'Property Views Today', value: mActivity.propertyViewsToday ?? 0, href: '/admin/views' },
    { label: 'Saved to Watchlist Today', value: mActivity.watchlistSavesToday ?? 0, href: '/admin/views' },
    { label: 'Offers Submitted Today', value: mActivity.offersSubmittedToday ?? 0, href: '/admin/views' },
    { label: 'New Conversations Started', value: mActivity.newConversationsToday ?? 0, href: '/admin/chats' },
    { label: 'Messages Sent Today', value: mActivity.messagesSentToday ?? 0, href: '/admin/chats' },
    { label: 'Buy Box Matches Today', value: mActivity.buyBoxMatchesToday ?? 0, href: '/admin/pending?type=buybox' },
    { label: 'Contact Requests', value: mActivity.contactRequestsToday ?? 0, href: '/admin/views' },
  ]

  const businessItems = [
    { label: 'Monthly Recurring Revenue', value: money(business.mrr ?? 0), href: '/admin/users' },
    { label: 'Revenue Today', value: money(business.revenueToday ?? SAMPLE.revenueToday), href: null, note: 'est.' },
    { label: 'Revenue This Month', value: money(business.revenueThisMonth ?? SAMPLE.revenueMTD), href: null, note: 'est.' },
    { label: 'Active Subscriptions', value: business.activeSubscriptions ?? 0, href: '/admin/users' },
    { label: 'Renewals This Month', value: business.renewalsThisMonth ?? 0, href: '/admin/users' },
    { label: 'Failed Payments', value: business.failedPayments ?? 0, href: '/admin/users' },
    { label: 'Trial Users', value: business.trialUsers ?? 0, href: '/admin/users' },
    { label: 'Free Users', value: business.freeUsers ?? SAMPLE.subscribers.free, href: '/admin/users' },
    { label: 'Premium Users', value: business.premiumUsers ?? SAMPLE.subscribers.premium, href: '/admin/users' },
    { label: 'VIP Users', value: business.vipUsers ?? SAMPLE.subscribers.vip, href: '/admin/users' },
  ]

  const userHealthItems = [
    { label: 'Never Logged In', value: userHealth.neverLoggedIn ?? 0, href: '/admin/users' },
    { label: 'Without a Buy Box', value: userHealth.withoutBuyBox ?? metrics.withoutBuyBox ?? 0, href: '/admin/pending?type=buybox' },
    { label: 'Without Profile Photo', value: userHealth.withoutPhoto ?? 0, href: '/admin/users' },
    { label: 'Sellers Without Active Listings', value: userHealth.sellersWithoutActiveListings ?? 0, href: '/admin/users' },
    { label: 'Inactive 30+ Days', value: userHealth.inactive30d ?? 0, href: '/admin/users' },
  ]

  const funnelStages = [
    { label: 'Listings', value: conversionFunnel.listings ?? metrics.totalProperties ?? 0 },
    { label: 'Views', value: conversionFunnel.views ?? metrics.totalViews ?? 0 },
    { label: 'Watchlist Saves', value: conversionFunnel.watchlistSaves ?? SAMPLE.funnelExtras.saved },
    { label: 'Conversations', value: conversionFunnel.conversations ?? 0 },
    { label: 'Offers', value: conversionFunnel.offers ?? SAMPLE.funnelExtras.offers },
    { label: 'Deals Closed', value: conversionFunnel.dealsClosed ?? metrics.sold ?? 0 },
  ]

  const metricItems = [
    {
      label: 'Subscribers',
      value: SAMPLE.subscribers.total,
      sub: `${SAMPLE.subscribers.free} Free · ${SAMPLE.subscribers.premium} Prem · ${SAMPLE.subscribers.vip} VIP`,
      href: '/admin/users',
    },
    ...kpis.map((k) => ({
      label: k.label,
      value: k.value,
      delta: k.delta,
      href: k.href,
    })),
  ]

  const notifCount = notifications.length || 0

  return (
    <div className="cc-dashboard cc-rows">
      <div className="cc-topbar">
        <div>
          <h1>Dashboard</h1>
          <p>Welcome back, here&apos;s what&apos;s happening across OffMarket Deals.</p>
        </div>
        <div className="cc-topbar-right">
          <div className="date-pill"><Icon name="calendar" size={16} /> {dateRange}</div>
          <button type="button" className="btn-secondary" onClick={() => navigate('/admin/users')}>
            <Icon name="download" size={14} /> Export Data
          </button>
          <button type="button" className="btn-primary" onClick={() => navigate('/admin/properties')}>
            <Icon name="plus" size={14} /> Add Listing
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => document.getElementById('cc-notifications')?.scrollIntoView({ behavior: 'smooth' })}
          >
            <Icon name="bell" size={18} />
            {notifCount > 0 && <span className="icon-badge">{notifCount}</span>}
          </button>
        </div>
      </div>

      {/* Borderless metrics row */}
      <section className="metrics-strip">
        {metricItems.map((m, i) => (
          <div key={m.label} className="metrics-strip-item-wrap">
            {i > 0 && <div className="metrics-divider" aria-hidden />}
            <div
              className={`metrics-item${m.href ? ' clickable' : ''}`}
              role={m.href ? 'button' : undefined}
              tabIndex={m.href ? 0 : undefined}
              onClick={m.href ? () => navigate(m.href) : undefined}
              onKeyDown={m.href ? (e) => { if (e.key === 'Enter') navigate(m.href) } : undefined}
            >
              <span className="metrics-label">{m.label}</span>
              <span className="metrics-value">
                {typeof m.value === 'number' ? m.value.toLocaleString() : m.value}
              </span>
              {m.sub && <span className="metrics-sub">{m.sub}</span>}
              {m.delta !== null && m.delta !== undefined && <Delta value={m.delta} />}
            </div>
          </div>
        ))}
      </section>

      <section className="exec-strip">
        <div className="exec-strip-head">
          <div className="section-label">Dashboard KPIs</div>
          <span className="exec-strip-tag">Live snapshot</span>
        </div>
        <ExecutiveKpiStrip items={executiveItems} onNavigate={navigate} />
      </section>

      <div className="cc-stack">
        {/* Live alerts */}
        <Panel className="row-panel" title="Alerts" note="needs attention">
          <div className="alerts-row">
            {alerts.length > 0 ? alerts.map((a) => (
              <button
                type="button"
                key={a.id}
                className={`alert-chip ${a.severity || 'info'}`}
                onClick={() => a.href && navigate(a.href)}
              >
                <span className="alert-dot" />
                <span>{a.text}</span>
                {a.sample && <em>sample</em>}
              </button>
            )) : (
              <p className="no-data">No active alerts — marketplace looks healthy</p>
            )}
          </div>
        </Panel>

        {/* Quick Actions full width */}
        <Panel className="dark row-panel" title="Quick Actions" note="Admin tools">
          <div className="qa-dark-grid">
            {quickActions.map((q) => (
              <button type="button" className="qa-btn" key={q.label} onClick={q.onClick}>
                <span className="qa-icon"><Icon name={q.icon} size={14} /></span>
                {q.label}
              </button>
            ))}
          </div>
        </Panel>

        <Panel className="row-panel elegant health-panel" title="Marketplace Health" note="today">
          <MetricGrid items={healthItems} onNavigate={navigate} variant="health" />
        </Panel>

        <Panel className="row-panel elegant activity-panel" title="Marketplace Activity" note="today">
          <MetricGrid items={activityItems} onNavigate={navigate} variant="activity" />
        </Panel>

        <Panel className="row-panel elegant business-panel" title="Business Metrics" note="platform owner">
          <MetricGrid items={businessItems} onNavigate={navigate} variant="business commerce" />
        </Panel>

        <Panel className="row-panel elegant" title="Conversion Funnel" note="where users drop off">
          <div className="conversion-track">
            {funnelStages.map((stage, i) => {
              const prev = i > 0 ? funnelStages[i - 1].value : null
              const rate = prev > 0 ? Math.round((stage.value / prev) * 1000) / 10 : null
              return (
                <div className="conversion-node" key={stage.label}>
                  {i > 0 && (
                    <div className="conversion-link">
                      <span className="conversion-chevron" aria-hidden />
                      {rate != null && (
                        <span className={`conversion-rate${rate >= 100 ? ' hot' : rate < 40 ? ' cold' : ''}`}>
                          {rate}%
                        </span>
                      )}
                    </div>
                  )}
                  <div className={`conversion-orb${i === funnelStages.length - 1 ? ' final' : ''}`}>
                    <strong>{Number(stage.value).toLocaleString()}</strong>
                  </div>
                  <div className="conversion-label">{stage.label}</div>
                  <div className="conversion-step">Step {i + 1}</div>
                </div>
              )
            })}
          </div>
        </Panel>

        {/* Buy Box — full-width elegant rail */}
        <Panel
          className="row-panel elegant"
          title="Buy Box Activity"
          action={<button type="button" className="link-btn" onClick={() => navigate('/admin/pending?type=buybox')}>View All <Icon name="arrowRight" size={14} /></button>}
        >
          <MetricGrid
            items={[
              { label: 'Total Buy Boxes', value: metrics.activeBuyBoxes, href: '/admin/pending?type=buybox' },
              { label: 'Active Buy Boxes', value: metrics.activeBuyBoxes, href: '/admin/pending?type=buybox' },
              { label: 'New This Week', value: metrics.newBuyBoxThisWeek, href: '/admin/users' },
              { label: 'Properties Matched', value: metrics.active, href: '/admin/properties' },
            ]}
            onNavigate={navigate}
          />
        </Panel>

        {/* Marketplace Funnel — editorial columns */}
        <Panel className="row-panel elegant" title="Marketplace Funnel">
          <div className="funnel-editorial">
            {funnel.map((f, i) => (
              <button
                type="button"
                className="funnel-ed-item"
                key={f.label}
                onClick={() => f.href && navigate(f.href)}
              >
                <span className="funnel-ed-step">{String(i + 1).padStart(2, '0')}</span>
                <span className={`funnel-ed-icon ${f.tone}`}><Icon name={f.icon} size={18} /></span>
                <span className="funnel-ed-label">{f.label}</span>
                {f.delta !== null && (
                  <span className={f.delta >= 0 ? 'delta up' : 'delta down'}>
                    {f.delta >= 0 ? '▲' : '▼'} {Math.abs(f.delta)}%
                  </span>
                )}
                <span className="funnel-ed-value">{f.value.toLocaleString()}</span>
              </button>
            ))}
          </div>
        </Panel>

        {/* Top property — wide horizontal listing row */}
        <Panel className="row-panel" title="Top Performing Property" note="(this week)">
          {topProp ? (
            <div className="listing-row">
              <div
                className="listing-row-img clickable"
                onClick={() => goTopProp('views')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') goTopProp('views') }}
              >
                {topPropImg ? <img src={topPropImg} alt={topProp.title} /> : <div className="top-prop-ph"><Icon name="home" size={24} /></div>}
              </div>
              <div className="listing-row-main">
                <h4
                  className="top-prop-title clickable-text"
                  role="button"
                  tabIndex={0}
                  onClick={() => goTopProp()}
                  onKeyDown={(e) => { if (e.key === 'Enter') goTopProp() }}
                >
                  {topProp.title || 'Untitled'}
                </h4>
                <div className="top-prop-city">
                  {topProp.location?.address?.city || ''}
                  {topProp.location?.address?.state ? `, ${topProp.location.address.state}` : ''}
                </div>
                <button type="button" className="btn-gold listing-cta" onClick={() => goTopProp()}>
                  View Analytics <Icon name="arrowRight" size={12} />
                </button>
              </div>
              <div className="listing-row-stats">
                <div className="clickable" role="button" tabIndex={0} onClick={() => goTopProp('views')} onKeyDown={(e) => { if (e.key === 'Enter') goTopProp('views') }}>
                  <Icon name="eye" size={14} />
                  <b>{(topInsights?.totalViews ?? topProp.totalViews ?? 0).toLocaleString()}</b>
                  <span>Views</span>
                </div>
                <div className="clickable" role="button" tabIndex={0} onClick={() => goTopProp('saves')} onKeyDown={(e) => { if (e.key === 'Enter') goTopProp('saves') }}>
                  <Icon name="heart" size={14} />
                  <b>{(topInsights?.saves ?? SAMPLE.topPropertyExtras.watchlists).toLocaleString()}</b>
                  <span>Saved</span>
                </div>
                <div className="clickable" role="button" tabIndex={0} onClick={() => goTopProp('questions')} onKeyDown={(e) => { if (e.key === 'Enter') goTopProp('questions') }}>
                  <Icon name="help" size={14} />
                  <b>{(topInsights?.questions ?? SAMPLE.topPropertyExtras.questions).toLocaleString()}</b>
                  <span>Questions</span>
                </div>
                <div className="clickable" role="button" tabIndex={0} onClick={() => goTopProp('offers')} onKeyDown={(e) => { if (e.key === 'Enter') goTopProp('offers') }}>
                  <Icon name="tag" size={14} />
                  <b>{(topInsights?.offers ?? SAMPLE.topPropertyExtras.offers).toLocaleString()}</b>
                  <span>Offers</span>
                </div>
              </div>
              <div className="listing-row-progress">
                <div className="progress-ring">
                  <StatusDoughnut
                    active={metrics.active || 0}
                    sold={metrics.sold || 0}
                    pending={metrics.pendingProps || Math.max(0, (metrics.totalProperties || 0) - (metrics.active || 0) - (metrics.sold || 0))}
                  />
                </div>
                <div className="progress-center">
                  <strong>{endedPct}%</strong>
                  <span>Sold</span>
                </div>
              </div>
            </div>
          ) : (
            <p className="no-data">No properties yet</p>
          )}
        </Panel>

        {/* Email — full width */}
        <Panel
          className="row-panel"
          title="Email Performance"
          note="(this week)"
          action={<button type="button" className="link-btn" onClick={() => navigate('/admin/email')}>Report <Icon name="arrowRight" size={14} /></button>}
        >
          <div className="analytics-metrics wide">
            {emailMetrics.map((m) => (
              <div
                key={m.label}
                className="perf-metric clickable"
                role="button"
                tabIndex={0}
                onClick={() => navigate(m.href)}
                onKeyDown={(e) => { if (e.key === 'Enter') navigate(m.href) }}
              >
                <div className="pm-value">{m.value}</div>
                <div className="pm-label">{m.label}</div>
                {m.sub && <span className="pm-pct">{m.sub}</span>}
              </div>
            ))}
          </div>
          <div className="perf-chart tall">
            <EmailPerfLine labels={emailSeriesLabels} sent={emailSeries.sent} opened={emailSeries.opened} clicked={emailSeries.clicked} />
          </div>
        </Panel>

        {/* Top Sellers — full width horizontal scroller/list */}
        <Panel
          className="row-panel"
          title="Top Sellers"
          note="(this week)"
          action={<button type="button" className="link-btn" onClick={() => navigate('/admin/users')}>View All <Icon name="arrowRight" size={14} /></button>}
        >
          <div className="seller-row-h">
            {metrics.topSellers.length > 0 ? metrics.topSellers.map((s) => {
              const badges = sellerBadges(s.user, s.tier)
              const statusTone = s.tier === 'vip' || s.tier === 'premium' ? 'done' : s.count > 0 ? 'progress' : 'pending'
              const statusLabel = s.tier === 'vip' ? 'VIP' : s.tier === 'premium' ? 'Premium' : s.count > 0 ? 'Active' : 'Pending'
              return (
                <div
                  className="seller-h-card clickable"
                  key={s.userId}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/admin/users/${s.userId}`)}
                  onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/admin/users/${s.userId}`) }}
                >
                  {s.user?.imgUrl ? (
                    <img className="seller-avatar" src={s.user.imgUrl} alt="" />
                  ) : (
                    <div className="seller-avatar">{(s.user?.name || s.user?.email || '?')?.charAt(0)?.toUpperCase() || '?'}</div>
                  )}
                  <div className="seller-h-copy">
                    <div className="seller-name">{s.user?.name || s.user?.email || 'Unknown seller'}</div>
                    <div className="seller-sub">{s.count} listings · {s.views.toLocaleString()} views</div>
                    {badges.length > 0 && (
                      <div className="seller-badges">
                        {badges.slice(0, 2).map((b) => (
                          <span key={b.label} className={`seller-badge ${b.tone}`}>{b.label}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className={`status-pill ${statusTone}`}>{statusLabel}</span>
                </div>
              )
            }) : <p className="no-data">No sellers yet</p>}
          </div>
        </Panel>

        {/* Transactions — full width */}
        <Panel className="row-panel" title="Recent Transactions" note="(sample)" action={<button type="button" className="link-btn">View All <Icon name="arrowRight" size={14} /></button>}>
          <div className="tx-table wide">
            <div className="tx-head">
              <span>Date</span><span>Type</span><span>Description</span><span>Amount</span><span>Status</span>
            </div>
            {SAMPLE.transactions.map((t, i) => (
              <div className="tx-row" key={i}>
                <span>{t.date}</span>
                <span>{t.type}</span>
                <span className="tx-desc">{t.desc}</span>
                <span className="tx-amount">${t.amount.toLocaleString()}</span>
                <span><span className="tx-status">{t.status}</span></span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="row-panel" title="Activity Feed" note="live marketplace events" action={<button type="button" className="link-btn" onClick={() => navigate('/admin/views')}>View All <Icon name="arrowRight" size={14} /></button>}>
          <div className="activity-list wide">
            {activity.length > 0 ? activity.slice(0, 12).map((a) => (
              <div
                className="activity-row clickable"
                key={a.id}
                role="button"
                tabIndex={0}
                onClick={() => a.href && navigate(a.href)}
                onKeyDown={(e) => { if (e.key === 'Enter' && a.href) navigate(a.href) }}
              >
                <span className={`activity-dot ${a.tone === 'gold' ? 'gold' : 'green'}`} />
                <div>
                  <div className="activity-title">{a.text}</div>
                  <div className="activity-sub">{a.sub}</div>
                </div>
                <span className="activity-time">{timeAgo(a.at)}</span>
              </div>
            )) : <p className="no-data">No marketplace activity yet</p>}
          </div>
        </Panel>

        <Panel className="row-panel" title="Pending Approvals" action={<button type="button" className="link-btn" onClick={() => navigate('/admin/pending')}>Open Queue <Icon name="arrowRight" size={14} /></button>}>
          <div className="priority-queue wide">
            {pendingQueue.map((p) => (
              <button type="button" className="priority-row" key={p.label} onClick={() => navigate(p.href)}>
                <span className={`priority-dot ${p.tone}`} />
                <span className="priority-label">{p.label}</span>
                <span className="priority-count">{p.value}</span>
              </button>
            ))}
          </div>
        </Panel>

        <Panel className="row-panel elegant" title="User Health" note="users that need attention">
          <MetricGrid items={userHealthItems} onNavigate={navigate} />
        </Panel>

        <Panel className="row-panel" title="Leaderboards" note="marketplace rankings">
          <div className="leaderboards-grid">
            <LeaderBoard title="Top Sellers" rows={leaderboards.topSellers} valueLabel="Total views" onNavigate={navigate} />
            <LeaderBoard title="Most Property Views" rows={leaderboards.mostPropertyViews} valueLabel="Views" onNavigate={navigate} />
            <LeaderBoard title="Most Listings" rows={leaderboards.mostListings} valueLabel="Listings" onNavigate={navigate} />
            <LeaderBoard title="Most Buyer Leads" rows={leaderboards.mostBuyerLeads} valueLabel="Leads / offers" onNavigate={navigate} />
            <LeaderBoard title="Most Deals Closed" rows={leaderboards.mostDealsClosed} valueLabel="Sold deals" onNavigate={navigate} />
            <LeaderBoard title="Top Buyers" rows={leaderboards.topBuyers} valueLabel="Offers submitted" onNavigate={navigate} />
            <LeaderBoard title="Most Offers Submitted" rows={leaderboards.mostOffersSubmitted} valueLabel="Offers" onNavigate={navigate} />
            <LeaderBoard title="Most Messages" rows={leaderboards.mostMessages} valueLabel="Messages" onNavigate={navigate} />
            <LeaderBoard title="Most Buy Box Matches" rows={leaderboards.mostBuyBoxMatches} valueLabel="Matches" onNavigate={navigate} />
          </div>
        </Panel>

        {/* SMS full width */}
        <Panel
          className="row-panel"
          title="SMS Performance"
          note="(this week)"
          action={<button type="button" className="link-btn" onClick={() => navigate('/admin/sms')}>Logs <Icon name="arrowRight" size={14} /></button>}
        >
          <div className="sms-inline wide">
            {smsMetrics.map((m) => (
              <div
                key={m.label}
                className="perf-metric clickable"
                role="button"
                tabIndex={0}
                onClick={() => navigate(m.href)}
                onKeyDown={(e) => { if (e.key === 'Enter') navigate(m.href) }}
              >
                <div className="pm-value">{typeof m.value === 'number' ? m.value.toLocaleString() : m.value}</div>
                <div className="pm-label">{m.label}</div>
              </div>
            ))}
          </div>
          <div className="perf-chart">
            <SmsPerfBar labels={emailSeriesLabels} delivered={sms.series} />
          </div>
        </Panel>

        {/* Notifications + System */}
        <div className="cc-row-split">
          <Panel className="row-panel grow-2" title="Notifications" action={<button type="button" className="link-btn" onClick={() => navigate('/admin/pending')}>View All <Icon name="arrowRight" size={14} /></button>}>
            <div className="notif-list" id="cc-notifications">
              {notifications.length > 0 ? notifications.map((n) => (
                <button type="button" className="notif-row" key={n.id} onClick={() => n.href && navigate(n.href)}>
                  <span className="notif-bell"><Icon name="bell" size={14} /></span>
                  <span className="notif-text">{n.text}</span>
                  <span className="activity-time">{n.at ? timeAgo(n.at) : ''}</span>
                </button>
              )) : (
                <p className="no-data">No notifications right now</p>
              )}
            </div>
          </Panel>

          <Panel className="row-panel grow-1" title="System Status">
            <div className="system-grid single">
              {systemStatus.length > 0 ? systemStatus.map((s) => (
                <div className="system-row" key={s.key}>
                  <span className={`system-dot ${s.ok ? 'ok' : 'bad'}`} />
                  <span>{s.label}</span>
                  <span className={`system-state ${s.ok ? 'ok' : 'bad'}`}>{s.ok ? 'Online' : 'Check'}</span>
                </div>
              )) : (
                <p className="no-data">Status unavailable</p>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
