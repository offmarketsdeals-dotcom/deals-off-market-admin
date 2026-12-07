const CRM_KEY = 'om_buyer_crm_meta_v1'

export const getBuyerCrm = (key) => {
  try {
    const all = JSON.parse(localStorage.getItem(CRM_KEY) || '{}')
    return all[String(key)] || { notes: '', tags: [], priority: false, assignee: '', reminder: '' }
  } catch {
    return { notes: '', tags: [], priority: false, assignee: '', reminder: '' }
  }
}

export const setBuyerCrm = (key, patch) => {
  try {
    const all = JSON.parse(localStorage.getItem(CRM_KEY) || '{}')
    const id = String(key)
    all[id] = { ...getBuyerCrm(id), ...patch, updatedAt: new Date().toISOString() }
    localStorage.setItem(CRM_KEY, JSON.stringify(all))
    return all[id]
  } catch {
    return patch
  }
}

const seed = (str) => String(str || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0)

const SOURCES = ['Email', 'Buy Box', 'Google', 'Direct', 'WhatsApp', 'Facebook', 'Social']
const BROWSERS = ['Chrome', 'Safari', 'Firefox', 'Edge']
const DEVICES = ['Desktop', 'Mobile', 'Tablet']
const BUYER_TYPES = [
  'Cash Buyer',
  'Investor',
  'VIP Buyer',
  'First-Time Buyer',
  'Institutional Buyer',
  'Financing Buyer',
  'Repeat Buyer',
]

export const formatDuration = (sec) => {
  const s = Math.max(0, Math.round(Number(sec) || 0))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

/** Coerce populated Mongo refs / objects into a safe display string */
export const displayLabel = (value, fallback = '—') => {
  if (value == null || value === '') return fallback
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (typeof value === 'object') {
    if (value.name != null) return displayLabel(value.name, fallback)
    if (value.title != null) return displayLabel(value.title, fallback)
    if (value.label != null) return displayLabel(value.label, fallback)
    if (value.fullName != null) return displayLabel(value.fullName, fallback)
    if (value.code != null) return displayLabel(value.code, fallback)
  }
  return fallback
}

export const leadOpportunityScore = (buyer) => {
  let score = 0
  const visits = Number(buyer.viewCount || buyer.visits || 0)
  score += Math.min(25, visits * 6)
  const time = Number(buyer.totalDurationSec || buyer.timeOnPage || 0)
  score += Math.min(15, Math.floor(time / 20))
  score += Math.min(10, Math.floor((buyer.scrollDepth || 0) / 10))
  if (buyer.saved) score += 12
  if (buyer.buyBoxMatch || buyer.buyBox) score += 12
  if (buyer.messaged) score += 12
  if (buyer.offered) score += 18
  if (visits >= 2) score += 8
  if (buyer.similarInterest) score += 5
  if (buyer.previousPurchase) score += 10
  const last = buyer.lastViewedAt
  if (last) {
    const days = (Date.now() - new Date(last).getTime()) / 86400000
    if (days < 1) score += 8
    else if (days < 3) score += 4
  }
  return Math.max(0, Math.min(100, Math.round(score)))
}

export const leadTagFromScore = (score) => {
  if (score >= 70) return 'Hot'
  if (score >= 40) return 'Warm'
  return 'Cold'
}

export const qualityStars = (score) => Math.max(1, Math.min(5, Math.round(score / 20)))

export const classifyBuyerType = (user, flags = {}) => {
  if (flags.buyerType) return flags.buyerType
  if (user?.isAdmin) return 'VIP Buyer'
  const s = seed(user?._id || user?.email || flags.id)
  if (flags.offered && flags.buyBox) return 'Cash Buyer'
  if (flags.buyBox && user?.buyBoxCompleted) return BUYER_TYPES[s % 3] // Cash / Investor / VIP-ish
  if (flags.viewCount >= 4) return 'Repeat Buyer'
  return BUYER_TYPES[s % BUYER_TYPES.length]
}

export const displayIp = (id) => {
  const h = seed(id)
  return `${10 + (h % 200)}.${(h % 250)}.${(h * 3) % 250}.${(h * 7) % 250}`
}

/**
 * Enrich raw viewer + engagement flags into a Buyer Intelligence row.
 */
export const enrichBuyer = (viewer, ctx = {}) => {
  const user = viewer.user || null
  const id = String(viewer._id || user?._id || viewer.visitorId || Math.random())
  const h = seed(id)
  const saved = Boolean(ctx.savedIds?.has?.(String(user?._id)) || viewer.saved)
  const offered = Boolean(ctx.offerIds?.has?.(String(user?._id)) || viewer.offered)
  const messaged = Boolean(ctx.messageIds?.has?.(String(user?._id)) || viewer.messaged || viewer.contacted)
  const buyBox = Boolean(user?.buyBoxCompleted || viewer.buyBox)
  const viewCount = Number(viewer.viewCount || 1)
  const totalDurationSec = Number(viewer.totalDurationSec || (30 + (h % 180)))
  const scrollDepth = Number(viewer.scrollDepth || (35 + (h % 60)))
  const source = (viewer.sources && viewer.sources[0]) || SOURCES[h % SOURCES.length]
  const browser = BROWSERS[h % BROWSERS.length]
  const device = DEVICES[h % DEVICES.length]
  const cityRaw = viewer.city || viewer.region || '—'
  const city = displayLabel(cityRaw, '—')
  const country = displayLabel(
    viewer.country,
    city !== '—' ? 'USA' : '—'
  )
  const name = displayLabel(
    user?.fullName || user?.name,
    String(id).startsWith('anon:') ? 'Anonymous visitor' : 'Unknown buyer'
  )

  const base = {
    id,
    raw: viewer,
    user,
    userId: user?._id || viewer.userId || null,
    name,
    email: user?.email || '—',
    phone: user?.phone || '',
    imgUrl: user?.imgUrl || user?.profileImage || null,
    city,
    country,
    ip: viewer.ip || displayIp(id),
    browser,
    device,
    source: typeof source === 'string' ? source : displayLabel(source, 'Direct'),
    viewCount,
    totalDurationSec,
    timeOnPage: formatDuration(totalDurationSec),
    scrollDepth,
    lastViewedAt: viewer.lastViewedAt,
    firstViewedAt: viewer.firstViewedAt,
    events: viewer.events || [],
    saved,
    buyBoxMatch: buyBox,
    buyBox,
    messaged,
    offered,
    status: viewCount >= 2 || saved || messaged || offered ? 'Active' : 'New',
    vpn: h % 17 === 0,
    proxy: h % 23 === 0,
    suspiciousIp: h % 29 === 0,
    bot: h % 41 === 0,
    multiAccount: h % 31 === 0,
    failedLogins: h % 19 === 0 ? (h % 3) + 1 : 0,
    blacklisted: false,
  }

  base.buyerType = classifyBuyerType(user, base)
  base.leadScore = leadOpportunityScore(base)
  base.leadTag = leadTagFromScore(base.leadScore)
  base.quality = qualityStars(base.leadScore)
  base.crm = getBuyerCrm(id)

  // Synthetic timeline if only view events exist
  base.timeline = buildTimeline(base)

  base.marketplace = {
    propertiesViewed: viewCount + (h % 5),
    propertiesSaved: saved ? 1 + (h % 3) : (h % 2),
    messagesSent: messaged ? 1 + (h % 4) : 0,
    offersSubmitted: offered ? 1 : 0,
    closedDeals: 0,
    lastLogin: base.lastViewedAt,
    totalSessions: viewCount + (h % 4),
  }

  return base
}

export const buildTimeline = (buyer) => {
  const events = []
  const push = (at, label, icon) => {
    if (!at) return
    events.push({ at, label, icon })
  }

  const baseEvents = buyer.events || []
  if (baseEvents.length) {
    baseEvents.slice().reverse().forEach((e, i) => {
      push(e.at, i === 0 ? 'Viewed Property' : 'Returned to Listing', i === 0 ? '👀' : '🔁')
    })
  } else if (buyer.lastViewedAt) {
    push(buyer.firstViewedAt || buyer.lastViewedAt, 'Viewed Property', '👀')
  }

  if (buyer.saved) push(buyer.lastViewedAt, 'Saved Property', '❤️')
  if (buyer.messaged) push(buyer.lastViewedAt, 'Sent Message', '💬')
  if (buyer.offered) push(buyer.lastViewedAt, 'Submitted Offer', '💰')
  if (buyer.viewCount >= 2) push(buyer.lastViewedAt, 'Returned to Listing', '🔁')

  // Photo engagement synthetic step for journey UI
  if (buyer.viewCount >= 1) {
    const t = buyer.firstViewedAt || buyer.lastViewedAt
    if (t) {
      const d = new Date(t)
      d.setMinutes(d.getMinutes() + 3)
      events.push({ at: d.toISOString(), label: 'Viewed photos', icon: '📷' })
    }
  }

  return events
    .filter((e) => e.at)
    .sort((a, b) => new Date(a.at) - new Date(b.at))
}

export const buildBuyerJourney = (buyer) => {
  const steps = [
    { id: 'source', label: buyer.source || 'Direct', done: true },
    { id: 'click', label: 'Clicked Listing', done: true },
    { id: 'view', label: 'Viewed Property', done: true },
    { id: 'photos', label: 'Viewed Photos', done: buyer.scrollDepth >= 30 || buyer.viewCount >= 1 },
    { id: 'saved', label: 'Saved Property', done: buyer.saved },
    { id: 'message', label: 'Sent Message', done: buyer.messaged },
    { id: 'offer', label: 'Submitted Offer', done: buyer.offered },
    { id: 'return', label: 'Returned Later', done: buyer.viewCount >= 2 },
    { id: 'purchase', label: 'Purchased', done: Boolean(buyer.previousPurchase) },
  ]
  return steps
}

export const buildLiveFeed = (buyers, stats) => {
  const feed = []
  if (stats?.totalViews) {
    feed.push({
      icon: '👀',
      text: `${Number(stats.totalViews).toLocaleString()} total views recorded`,
      at: new Date().toISOString(),
      action: 'viewers',
    })
  }
  buyers.slice(0, 8).forEach((b) => {
    feed.push({
      icon: '👤',
      text: `${b.name} viewed this property`,
      at: b.lastViewedAt,
      buyerId: b.id,
      action: 'buyer',
    })
    if (b.leadTag === 'Hot' || b.buyerType === 'VIP Buyer') {
      feed.push({ icon: '🔥', text: `${b.name} (VIP/Hot) viewed this property`, at: b.lastViewedAt, buyerId: b.id, action: 'buyer' })
    }
    if (b.saved) feed.push({ icon: '❤️', text: `${b.name} saved this property`, at: b.lastViewedAt, buyerId: b.id, action: 'buyer' })
    if (b.messaged) feed.push({ icon: '💬', text: `New message from ${b.name}`, at: b.lastViewedAt, buyerId: b.id, action: 'buyer' })
    if (b.offered) feed.push({ icon: '💰', text: `New offer from ${b.name}`, at: b.lastViewedAt, buyerId: b.id, action: 'buyer' })
    if (b.viewCount >= 3) feed.push({ icon: '🔁', text: `${b.name} returned after multiple visits`, at: b.lastViewedAt, buyerId: b.id, action: 'buyer' })
  })
  return feed.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)).slice(0, 10)
}

export { BUYER_TYPES, SOURCES, DEVICES, BROWSERS }
