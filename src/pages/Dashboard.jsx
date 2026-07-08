import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAdminUsers, useAdminProperties } from '../hooks/useAdminQueries'
import { EmailPerfLine, SmsPerfBar } from '../components/Charts/Charts'
import PropertyDetailsModal from '../components/PropertyDetailsModal'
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
  box: <><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></>,
  home: <path d="M3 9.5 12 3l9 6.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5z" />,
  eye: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  heart: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z" />,
  help: <><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  tag: <><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,
  bell: <><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><polyline points="22,6 12,13 2,6" /></>,
  message: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  arrowRight: <><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></>,
  activity: <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />,
  fileText: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></>,
  userPlus: <><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="20" y1="8" x2="20" y2="14" /><line x1="23" y1="11" x2="17" y2="11" /></>,
}

const Icon = ({ name, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {I[name]}
  </svg>
)

/* ------------------------------------------------------------------ */
/* SAMPLE DATA — panels below have no backend source yet.              */
/* Replace with real /admin/stats endpoints when available.           */
/* ------------------------------------------------------------------ */
const SAMPLE = {
  subscribers: { total: 2478, free: 183, premium: 41, vip: 12 },
  revenueMTD: 4890,
  funnelExtras: { saved: 920, savedDelta: 10.9, questions: 214, questionsDelta: 23.3, offers: 37, offersDelta: 17.3, viewedDelta: -92.3 },
  topPropertyExtras: { watchlists: 18, questions: 7, offers: 3 },
  email: {
    sent: 12843, sentDelta: 21, delivered: 12021, deliveredPct: 93.6,
    openRate: 32.6, openDelta: 5.2, clickRate: 8.7, clickDelta: 2.1, bounceRate: 2.1, bounceDelta: 0.3,
    series: {
      sent: [5800, 5200, 5600, 5400, 5900, 5300, 5700],
      opened: [1900, 1700, 2000, 1850, 2100, 1750, 1950],
      clicked: [520, 480, 600, 540, 640, 500, 560],
    },
  },
  sms: {
    sent: 4112, sentDelta: 18, delivered: 3876, deliveredPct: 94.3, failed: 136, failedPct: 3.3, optOuts: 45, optOutsPct: 1.1,
    series: [560, 540, 610, 580, 640, 520, 560],
  },
  transactions: [
    { date: 'Jun 16, 2026', type: 'Subscription', desc: 'VIP Plan - Ajit Patel', amount: 297, status: 'Completed' },
    { date: 'Jun 16, 2026', type: 'Payment', desc: 'Property Deal - 123 Main St', amount: 6500, status: 'Completed' },
    { date: 'Jun 15, 2026', type: 'Subscription', desc: 'Premium Plan - John Smith', amount: 97, status: 'Completed' },
    { date: 'Jun 15, 2026', type: 'Payment', desc: 'Buy Box - Cleveland Investors', amount: 49, status: 'Completed' },
    { date: 'Jun 14, 2026', type: 'Subscription', desc: 'VIP Plan - Legacy Holdings', amount: 297, status: 'Completed' },
  ],
  approvals: [
    { label: 'Pending Listings', value: 5, icon: 'home' },
    { label: 'Buy Boxes', value: 3, icon: 'target' },
    { label: 'User Registrations', value: 2, icon: 'userPlus' },
    { label: 'Property Edits', value: 1, icon: 'fileText' },
  ],
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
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

const Delta = ({ value }) => {
  if (value === null || value === undefined) return null
  const up = value >= 0
  return (
    <span className={`delta ${up ? 'up' : 'down'}`}>
      {up ? '▲' : '▼'} {Math.abs(value)}% <span className="delta-note">vs last 7 days</span>
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Reusable card shell                                                 */
/* ------------------------------------------------------------------ */
const Panel = ({ title, note, action, children, className = '' }) => (
  <section className={`panel ${className}`}>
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

/* ================================================================== */
const Dashboard = () => {
  const navigate = useNavigate()
  const [selectedPropertyId, setSelectedPropertyId] = useState(null)

  const { data: usersData } = useAdminUsers(1, 1000)
  const { data: propertiesData } = useAdminProperties(1, 1000)

  const allUsers = useMemo(() => usersData?.data || [], [usersData])
  const allProperties = useMemo(() => propertiesData?.data || [], [propertiesData])

  const metrics = useMemo(() => {
    const totalUsers = usersData?.meta?.count ?? allUsers.length
    const totalProperties = propertiesData?.meta?.count ?? allProperties.length
    const active = allProperties.filter((p) => p.propertyStatus === 'active').length
    const sold = allProperties.filter((p) => p.propertyStatus === 'sold').length
    const totalViews = allProperties.reduce((s, p) => s + (p.totalViews || 0), 0)
    const buyBoxUsers = allUsers.filter((u) => u.buyBoxCompleted)
    const newBuyBoxThisWeek = buyBoxUsers.filter((u) => u.createdAt && new Date(u.createdAt) >= daysAgo(7)).length

    // Top performing property (by views)
    const topProperty = [...allProperties].sort((a, b) => (b.totalViews || 0) - (a.totalViews || 0))[0] || null

    // Top sellers — group properties by owner email, map name from users
    const nameByEmail = {}
    allUsers.forEach((u) => { if (u.email) nameByEmail[u.email.toLowerCase()] = u })
    const sellerMap = {}
    allProperties.forEach((p) => {
      const key = (p.email || p.user || 'unknown').toString().toLowerCase()
      if (!sellerMap[key]) sellerMap[key] = { key, views: 0, count: 0, user: nameByEmail[key] || null }
      sellerMap[key].views += p.totalViews || 0
      sellerMap[key].count += 1
    })
    const topSellers = Object.values(sellerMap)
      .sort((a, b) => b.views - a.views)
      .slice(0, 5)

    // Recent activity — merge recent users + properties
    const activity = [
      ...allUsers.slice(0, 6).map((u) => ({
        id: `u-${u._id}`, type: 'user', title: `New user joined`, sub: u.name || u.email, at: u.createdAt, icon: 'userPlus',
      })),
      ...allProperties.slice(0, 6).map((p) => ({
        id: `p-${p._id}`,
        type: p.propertyStatus === 'sold' ? 'sold' : 'property',
        title: p.propertyStatus === 'sold' ? 'Property sold' : 'New property posted',
        sub: `${p.title || 'Property'}${p.location?.address?.city ? ', ' + p.location.address.city : ''}`,
        at: p.createdAt,
        icon: p.propertyStatus === 'sold' ? 'dollar' : 'home',
      })),
    ]
      .filter((a) => a.at)
      .sort((a, b) => new Date(b.at) - new Date(a.at))
      .slice(0, 5)

    return {
      totalUsers, usersTrend: trend7d(allUsers),
      totalProperties, active, sold, totalViews,
      activeBuyBoxes: buyBoxUsers.length, newBuyBoxThisWeek,
      topProperty, topSellers, activity,
      propTrend: trend7d(allProperties),
    }
  }, [allUsers, allProperties, usersData, propertiesData])

  const dateRange = `${daysAgo(6).toLocaleString('en-US', { month: 'short', day: 'numeric' })} – ${new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`

  const kpis = [
    { label: 'Total Users', value: metrics.totalUsers, icon: 'users', accent: 'gold', delta: metrics.usersTrend },
    { label: 'Active Deals', value: metrics.active, icon: 'briefcase', accent: 'success', delta: metrics.propTrend },
    { label: 'Active Buy Boxes', value: metrics.activeBuyBoxes, icon: 'target', accent: 'info', delta: null },
    { label: 'Revenue (MTD)', value: `$${SAMPLE.revenueMTD.toLocaleString()}`, icon: 'dollar', accent: 'navy', delta: 9 },
  ]

  const funnel = [
    { label: 'Properties Posted', value: metrics.totalProperties, icon: 'home', delta: null, tone: 'gold' },
    { label: 'Properties Viewed', value: metrics.totalViews, icon: 'eye', delta: SAMPLE.funnelExtras.viewedDelta, tone: 'info' },
    { label: 'Properties Saved', value: SAMPLE.funnelExtras.saved, icon: 'heart', delta: SAMPLE.funnelExtras.savedDelta, tone: 'purple' },
    { label: 'Questions Asked', value: SAMPLE.funnelExtras.questions, icon: 'help', delta: SAMPLE.funnelExtras.questionsDelta, tone: 'warning' },
    { label: 'Offers Submitted', value: SAMPLE.funnelExtras.offers, icon: 'tag', delta: SAMPLE.funnelExtras.offersDelta, tone: 'danger' },
  ]

  const quickActions = [
    { label: 'Add New Property', icon: 'home', onClick: () => navigate('/admin/properties') },
    { label: 'Add New Buy Box', icon: 'target', onClick: () => navigate('/admin/users') },
    { label: 'Send Email Campaign', icon: 'mail', onClick: () => {} },
    { label: 'View All Deals', icon: 'briefcase', onClick: () => navigate('/admin/properties') },
    { label: 'Generate Report', icon: 'fileText', onClick: () => {} },
  ]

  const topProp = metrics.topProperty
  const topPropImg = topProp?.images?.[topProp?.mainPhotoIndex || 0]

  return (
    <div className="cc-dashboard">
      {/* Topbar */}
      <div className="cc-topbar">
        <div>
          <h1>Dashboard</h1>
          <p>Welcome back, here's what's happening with your marketplace.</p>
        </div>
        <div className="cc-topbar-right">
          <div className="date-pill"><Icon name="calendar" size={16} /> {dateRange}</div>
          <button className="icon-btn"><Icon name="bell" size={18} /><span className="icon-badge">3</span></button>
          <button className="icon-btn"><Icon name="settings" size={18} /></button>
        </div>
      </div>

      {/* KPI row */}
      <div className="cc-kpi-grid">
        {kpis.map((k) => (
          <div key={k.label} className={`kpi-card ${k.accent}`}>
            <div className="kpi-top">
              <span className="kpi-label">{k.label}</span>
              <span className="kpi-icon"><Icon name={k.icon} size={18} /></span>
            </div>
            <div className="kpi-value">{typeof k.value === 'number' ? k.value.toLocaleString() : k.value}</div>
            {k.delta !== null && <Delta value={k.delta} />}
          </div>
        ))}

        {/* Subscribers card (sample) */}
        <div className="kpi-card gold subs-card">
          <div className="kpi-top">
            <span className="kpi-label">Subscribers</span>
            <span className="kpi-icon"><Icon name="star" size={18} /></span>
          </div>
          <div className="kpi-value">{SAMPLE.subscribers.total.toLocaleString()}</div>
          <div className="subs-breakdown">
            <span><b>{SAMPLE.subscribers.free}</b> Free</span>
            <span><b>{SAMPLE.subscribers.premium}</b> Premium</span>
            <span><b>{SAMPLE.subscribers.vip}</b> VIP</span>
          </div>
        </div>
      </div>

      {/* Mid row */}
      <div className="cc-mid-grid">
        <Panel title="Buy Box Activity" action={<button className="link-btn" onClick={() => navigate('/admin/users')}>View All Buy Boxes <Icon name="arrowRight" size={14} /></button>}>
          <div className="mini-grid">
            <div className="mini-stat"><div className="mini-value">{metrics.activeBuyBoxes.toLocaleString()}</div><div className="mini-label">Total Buy Boxes</div></div>
            <div className="mini-stat"><div className="mini-value">{metrics.activeBuyBoxes.toLocaleString()}</div><div className="mini-label">Active Buy Boxes</div></div>
            <div className="mini-stat"><div className="mini-value">{metrics.newBuyBoxThisWeek}</div><div className="mini-label">New (This Week)</div></div>
            <div className="mini-stat"><div className="mini-value">{metrics.active}</div><div className="mini-label">Properties Matched</div></div>
          </div>
        </Panel>

        <Panel title="Marketplace Funnel">
          <div className="funnel">
            {funnel.map((f, i) => (
              <div className="funnel-row" key={f.label}>
                <span className={`funnel-icon ${f.tone}`}><Icon name={f.icon} size={16} /></span>
                <span className="funnel-label">{f.label}</span>
                <span className="funnel-value">{f.value.toLocaleString()}</span>
                {f.delta !== null && (
                  <span className={`funnel-delta ${f.delta >= 0 ? 'up' : 'down'}`}>
                    {f.delta >= 0 ? '▲' : '▼'} {Math.abs(f.delta)}%
                  </span>
                )}
                {i < funnel.length - 1 && <span className="funnel-connector" />}
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Top Performing Property" note="(this week)">
          {topProp ? (
            <div className="top-prop">
              <div
                className="top-prop-img clickable"
                onClick={() => setSelectedPropertyId(topProp._id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') setSelectedPropertyId(topProp._id) }}
              >
                {topPropImg ? <img src={topPropImg} alt={topProp.title} /> : <div className="top-prop-ph"><Icon name="home" size={28} /></div>}
              </div>
              <div className="top-prop-title">{topProp.title || 'Untitled'}</div>
              <div className="top-prop-city">{topProp.location?.address?.city || ''}{topProp.location?.address?.state ? `, ${topProp.location.address.state}` : ''}</div>
              <button className="btn-gold" onClick={() => setSelectedPropertyId(topProp._id)}>View Property Analytics <Icon name="arrowRight" size={14} /></button>
              <div className="top-prop-stats">
                <div><Icon name="eye" size={16} /><b>{(topProp.totalViews || 0).toLocaleString()}</b><span>Views</span></div>
                <div><Icon name="heart" size={16} /><b>{SAMPLE.topPropertyExtras.watchlists}</b><span>Watchlists</span></div>
                <div><Icon name="help" size={16} /><b>{SAMPLE.topPropertyExtras.questions}</b><span>Questions</span></div>
                <div><Icon name="tag" size={16} /><b>{SAMPLE.topPropertyExtras.offers}</b><span>Offers</span></div>
              </div>
            </div>
          ) : (
            <p className="no-data">No properties yet</p>
          )}
        </Panel>
      </div>

      {/* Performance row */}
      <div className="cc-perf-grid">
        <Panel title="Top Sellers" note="(this week)" action={<button className="link-btn" onClick={() => navigate('/admin/properties')}>View All <Icon name="arrowRight" size={14} /></button>}>
          <div className="seller-list">
            {metrics.topSellers.length > 0 ? metrics.topSellers.map((s, i) => (
              <div className="seller-row" key={s.key}>
                <span className={`seller-rank r${i + 1}`}>{i + 1}</span>
                <div className="seller-avatar">{(s.user?.name || s.key)?.charAt(0)?.toUpperCase() || '?'}</div>
                <div className="seller-info">
                  <div className="seller-name">{s.user?.name || s.key}</div>
                  <div className="seller-sub">{s.count} {s.count === 1 ? 'Property' : 'Properties'}</div>
                </div>
                <div className="seller-views"><b>{s.views.toLocaleString()}</b><span>Total Views</span></div>
              </div>
            )) : <p className="no-data">No sellers yet</p>}
          </div>
        </Panel>

        <Panel title="Email Performance" note="(this week)">
          <div className="perf-metrics">
            <div className="perf-metric"><div className="pm-value">{SAMPLE.email.sent.toLocaleString()}</div><div className="pm-label">Total Sent</div><span className="delta up">▲ {SAMPLE.email.sentDelta}%</span></div>
            <div className="perf-metric"><div className="pm-value">{SAMPLE.email.delivered.toLocaleString()}</div><div className="pm-label">Delivered</div><span className="pm-pct">{SAMPLE.email.deliveredPct}%</span></div>
            <div className="perf-metric"><div className="pm-value">{SAMPLE.email.openRate}%</div><div className="pm-label">Open Rate</div><span className="delta up">▲ {SAMPLE.email.openDelta}%</span></div>
            <div className="perf-metric"><div className="pm-value">{SAMPLE.email.clickRate}%</div><div className="pm-label">Click Rate</div><span className="delta up">▲ {SAMPLE.email.clickDelta}%</span></div>
            <div className="perf-metric"><div className="pm-value">{SAMPLE.email.bounceRate}%</div><div className="pm-label">Bounce Rate</div><span className="delta down">▼ {SAMPLE.email.bounceDelta}%</span></div>
          </div>
          <div className="perf-chart">
            <EmailPerfLine labels={weekLabels()} sent={SAMPLE.email.series.sent} opened={SAMPLE.email.series.opened} clicked={SAMPLE.email.series.clicked} />
          </div>
        </Panel>

        <Panel title="SMS Performance" note="(this week)">
          <div className="perf-metrics sms">
            <div className="perf-metric"><div className="pm-value">{SAMPLE.sms.sent.toLocaleString()}</div><div className="pm-label">Total Sent</div><span className="delta up">▲ {SAMPLE.sms.sentDelta}%</span></div>
            <div className="perf-metric"><div className="pm-value">{SAMPLE.sms.delivered.toLocaleString()}</div><div className="pm-label">Delivered</div><span className="pm-pct">{SAMPLE.sms.deliveredPct}%</span></div>
            <div className="perf-metric"><div className="pm-value">{SAMPLE.sms.failed}</div><div className="pm-label">Failed</div><span className="pm-pct">{SAMPLE.sms.failedPct}%</span></div>
            <div className="perf-metric"><div className="pm-value">{SAMPLE.sms.optOuts}</div><div className="pm-label">Opt Outs</div><span className="pm-pct">{SAMPLE.sms.optOutsPct}%</span></div>
          </div>
          <div className="perf-chart">
            <SmsPerfBar labels={weekLabels()} delivered={SAMPLE.sms.series} />
          </div>
        </Panel>
      </div>

      {/* Bottom row */}
      <div className="cc-bottom-grid">
        <Panel title="Recent Activity" action={<button className="link-btn" onClick={() => navigate('/admin/users')}>View All <Icon name="arrowRight" size={14} /></button>}>
          <div className="activity-list">
            {metrics.activity.length > 0 ? metrics.activity.map((a) => (
              <div className="activity-row" key={a.id}>
                <span className={`activity-icon ${a.type}`}><Icon name={a.icon} size={16} /></span>
                <div className="activity-info">
                  <div className="activity-title">{a.title}</div>
                  <div className="activity-sub">{a.sub}</div>
                </div>
                <span className="activity-time">{timeAgo(a.at)}</span>
              </div>
            )) : <p className="no-data">No recent activity</p>}
          </div>
        </Panel>

        <Panel title="Recent Transactions" note="(sample)" action={<button className="link-btn">View All <Icon name="arrowRight" size={14} /></button>}>
          <div className="tx-table">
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

        <div className="cc-bottom-right">
          <Panel title="Pending Approvals" note="(sample)">
            <div className="approvals-grid">
              {SAMPLE.approvals.map((a) => (
                <div className="approval-card" key={a.label}>
                  <span className="approval-icon"><Icon name={a.icon} size={18} /></span>
                  <div className="approval-value">{a.value}</div>
                  <div className="approval-label">{a.label}</div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Quick Actions">
            <div className="qa-grid">
              {quickActions.map((q) => (
                <button className="qa-btn" key={q.label} onClick={q.onClick}>
                  <span className="qa-icon"><Icon name={q.icon} size={18} /></span>
                  {q.label}
                </button>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      {selectedPropertyId && (
        <PropertyDetailsModal propertyId={selectedPropertyId} onClose={() => setSelectedPropertyId(null)} />
      )}
    </div>
  )
}

export default Dashboard
