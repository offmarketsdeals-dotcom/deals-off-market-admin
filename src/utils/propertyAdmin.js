const META_KEY = 'om_admin_property_meta_v1'
const METRICS_KEY = 'om_admin_property_metrics_v1'

export const getAllPropertyMeta = () => {
  try {
    return JSON.parse(localStorage.getItem(META_KEY) || '{}')
  } catch {
    return {}
  }
}

export const getPropertyMeta = (id) => {
  const all = getAllPropertyMeta()
  return all[String(id)] || {
    listingType: 'standard',
    featured: false,
    adminStatus: null,
    notes: '',
  }
}

export const setPropertyMeta = (id, patch) => {
  const all = getAllPropertyMeta()
  const key = String(id)
  all[key] = { ...getPropertyMeta(key), ...patch, updatedAt: new Date().toISOString() }
  localStorage.setItem(META_KEY, JSON.stringify(all))
  return all[key]
}

export const getCachedMetrics = () => {
  try {
    return JSON.parse(sessionStorage.getItem(METRICS_KEY) || '{}')
  } catch {
    return {}
  }
}

export const cachePropertyMetrics = (id, metrics) => {
  const all = getCachedMetrics()
  all[String(id)] = { ...metrics, cachedAt: Date.now() }
  sessionStorage.setItem(METRICS_KEY, JSON.stringify(all))
  return all[String(id)]
}

export const formatMoney = (n) => {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return `$${Number(n).toLocaleString()}`
}

export const formatDate = (d, withTime = false) => {
  if (!d) return '—'
  const opts = withTime
    ? { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { month: 'short', day: 'numeric', year: 'numeric' }
  return new Date(d).toLocaleString('en-US', opts)
}

export const timeAgo = (date) => {
  if (!date) return '—'
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 30) return `${days}d ago`
  return formatDate(date)
}

export const daysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(0, 0, 0, 0)
  return d
}

export const trend7d = (items, dateKey = 'createdAt') => {
  const start = daysAgo(7)
  const prevStart = daysAgo(14)
  let cur = 0
  let prev = 0
  items.forEach((it) => {
    if (!it?.[dateKey]) return
    const d = new Date(it[dateKey])
    if (d >= start) cur++
    else if (d >= prevStart) prev++
  })
  if (prev === 0) return cur > 0 ? 100 : 0
  return Math.round(((cur - prev) / prev) * 1000) / 10
}

export const addressLine = (p) => {
  const a = p?.location?.address || {}
  return [a.streetAddress, a.unit, a.city, a.state, a.zipCode].filter(Boolean).join(', ') || 'Address TBD'
}

export const cityState = (p) => {
  const a = p?.location?.address || {}
  return [a.city, a.state].filter(Boolean).join(', ') || '—'
}

export const propertyImage = (p) => p?.images?.[p?.mainPhotoIndex || 0] || p?.images?.[0] || null

export const listingTypeLabel = (type) => {
  const map = {
    featured: 'Featured',
    premium: 'Premium',
    exclusive: 'Exclusive Off-Market',
    standard: 'Standard',
  }
  return map[type] || 'Standard'
}

// Pause only hides a live listing and Unpause only restores a paused one. Without this, pausing a
// pending or rejected listing and then unpausing it would approve it.
export const canPause = (p) => !p?.adminStatus || p.adminStatus === 'ok'
export const canUnpause = (p) => p?.adminStatus === 'paused'

export const resolveStatus = (property, meta) => {
  const dbAdmin = property?.adminStatus
  if (dbAdmin === 'paused' || dbAdmin === 'pending' || dbAdmin === 'rejected') return dbAdmin
  if (meta?.adminStatus === 'paused') return 'paused'
  if (meta?.adminStatus === 'pending') return 'pending'
  if (meta?.adminStatus === 'rejected') return 'rejected'
  return property?.propertyStatus || 'active'
}

// Heat score (0-100), computed only from real platform data:
//   views 1 pt each (max 30) + saves 5 each (max 20) + Buy Box matches 3 each (max 15)
//   + conversations 5 each (max 15) + offers 10 each (max 20).
export const HEAT_FORMULA = 'Views 1 pt each (max 30) + saves 5 each (max 20) + Buy Box matches 3 each (max 15) + conversations 5 each (max 15) + offers 10 each (max 20)'
export const heatScore = ({ views = 0, saves = 0, matches = 0, offers = 0, leads = 0 }) => {
  const pts = Math.min(30, views) + Math.min(20, saves * 5) + Math.min(15, matches * 3) + Math.min(15, leads * 5) + Math.min(20, offers * 10)
  return Math.max(0, Math.min(100, Math.round(pts)))
}

export const interestScore = (viewer) => {
  let score = 0
  score += Math.min(40, (viewer.viewCount || viewer.visits || 0) * 8)
  if (viewer.saved) score += 15
  if (viewer.buyBox) score += 15
  if (viewer.contacted) score += 15
  if (viewer.offered) score += 20
  const last = viewer.lastViewedAt || viewer.lastViewed
  if (last) {
    const days = (Date.now() - new Date(last).getTime()) / 86400000
    if (days < 1) score += 10
    else if (days < 7) score += 5
  }
  return Math.max(0, Math.min(100, Math.round(score)))
}

export const formatDuration = (sec) => {
  if (!sec || sec <= 0) return 'N/A'
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0')
}

/** Engagement for one listing. Every number comes from the API (liveEngagement); nothing is estimated. */
export const estimateEngagement = (property) => {
  const l = property?.liveEngagement || {}
  return {
    views: Number(property?.totalViews || 0),
    unique: l.uniqueViewers ?? 0,
    registered: l.registeredViewers ?? 0,
    anonymous: l.anonymousViewers ?? 0,
    saves: l.saves ?? 0,
    matches: l.matches ?? 0,
    offers: l.offers ?? 0,
    leads: l.conversations ?? property?.conversations ?? 0,
    conversations: l.conversations ?? property?.conversations ?? 0,
    shares: Number(property?.shares || 0),
    avgTime: formatDuration(l.avgTimeSec),
    lastViewedAt: l.lastViewedAt || null,
    views7d: l.views7d ?? 0,
    viewsPrev7d: l.viewsPrev7d ?? 0,
    live: true,
  }
}

export const enrichProperty = (property, { owner = null, meta = null } = {}) => {
  const m = meta || getPropertyMeta(property._id)
  const eng = estimateEngagement(property)
  const status = resolveStatus(property, m)
  const featured = Boolean(property?.featured ?? m.featured)
  const listingType = featured ? 'featured' : (m.listingType || 'standard')
  const typeName = property?.propertyType?.name
    || (typeof property?.propertyType === 'string' ? property.propertyType : null)
    || '—'
  return {
    ...property,
    owner,
    ownerId: owner?._id || property.user,
    meta: m,
    listingType,
    propertyTypeName: typeName,
    featured,
    displayStatus: status,
    engagement: eng,
    heat: heatScore(eng),
    image: propertyImage(property),
    address: addressLine(property),
    cityState: cityState(property),
  }
}

export const publicPropertyUrl = (weburl, id) => `${weburl}/property/${id}`
