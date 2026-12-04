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

export const resolveStatus = (property, meta) => {
  const dbAdmin = property?.adminStatus
  if (dbAdmin === 'paused' || dbAdmin === 'pending' || dbAdmin === 'rejected') return dbAdmin
  if (meta?.adminStatus === 'paused') return 'paused'
  if (meta?.adminStatus === 'pending') return 'pending'
  if (meta?.adminStatus === 'rejected') return 'rejected'
  return property?.propertyStatus || 'active'
}

export const heatScore = ({ views = 0, saves = 0, matches = 0, offers = 0, leads = 0 }) => {
  const raw = views * 0.15 + saves * 4 + matches * 6 + offers * 10 + leads * 5
  return Math.max(0, Math.min(100, Math.round(raw / Math.max(8, Math.sqrt(views + 1)))))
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

/** Stable engagement placeholders until per-property bulk metrics exist; drawer overwrites with live stats */
export const estimateEngagement = (property) => {
  const views = Number(property?.totalViews || 0)
  const seed = String(property?._id || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  const cached = getCachedMetrics()[String(property?._id)]
  const live = property?.liveStats
  if (live && !cached) {
    // Real numbers computed by the API (no synthetic estimates).
    return {
      views: live.views ?? views,
      unique: live.views ?? views,
      saves: live.saves ?? 0,
      matches: 0,
      offers: live.offers ?? 0,
      leads: live.conversations ?? 0,
      conversations: live.conversations ?? 0,
      shares: Number(property?.shares || 0),
      avgTime: '—',
      live: true,
    }
  }
  if (cached) {
    return {
      views: cached.totalViews ?? views,
      unique: cached.uniqueViewers ?? Math.max(1, Math.round(views * 0.55)),
      saves: cached.saves ?? 0,
      matches: cached.matches ?? 0,
      offers: cached.offers ?? 0,
      leads: cached.leads ?? cached.questions ?? 0,
      conversations: cached.conversations ?? property?.conversations ?? 0,
      shares: cached.shares ?? property?.shares ?? 0,
      avgTime: cached.avgTime || '02:12',
      live: true,
    }
  }
  return {
    views,
    unique: views ? Math.max(1, Math.round(views * (0.45 + (seed % 20) / 100))) : 0,
    saves: views ? Math.max(0, Math.floor(views * (0.04 + (seed % 6) / 100))) : 0,
    matches: views ? Math.max(0, Math.floor(views * (0.015 + (seed % 4) / 100))) : 0,
    offers: views ? Math.max(0, Math.floor(views * (0.008 + (seed % 3) / 100))) : 0,
    leads: views ? Math.max(0, Math.floor(views * (0.03 + (seed % 5) / 100))) : 0,
    conversations: Number(property?.conversations || 0),
    shares: Number(property?.shares || 0),
    avgTime: `0${1 + (seed % 4)}:${String(10 + (seed % 50)).padStart(2, '0')}`,
    live: false,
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
