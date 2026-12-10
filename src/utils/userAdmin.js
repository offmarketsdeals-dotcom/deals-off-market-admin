const META_KEY = 'om_admin_user_meta_v1'

export const TAG_OPTIONS = ['VIP', 'Investor', 'Premium', 'High Activity', 'Watch', 'Support']

export const getAllUserMeta = () => {
  try {
    return JSON.parse(localStorage.getItem(META_KEY) || '{}')
  } catch {
    return {}
  }
}

export const getUserMeta = (userId) => {
  const all = getAllUserMeta()
  return all[String(userId)] || { notes: '', tags: [], status: null }
}

export const setUserMeta = (userId, patch) => {
  const all = getAllUserMeta()
  const id = String(userId)
  const next = { ...getUserMeta(id), ...patch, updatedAt: new Date().toISOString() }
  // Explicit undefined removes a key (used to clear subscription overrides).
  Object.keys(patch || {}).forEach((k) => {
    if (patch[k] === undefined) delete next[k]
  })
  all[id] = next
  localStorage.setItem(META_KEY, JSON.stringify(all))
  return all[id]
}

export const planLabelFromTier = (tier) => {
  if (!tier || tier === 'basic' || tier === 'inactive') return 'Free'
  if (tier === 'vip') return 'VIP'
  if (tier === 'premium' || tier === 'pro') return 'Premium'
  return tierLabel(tier)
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

export const money = (n) => {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return `$${Number(n).toLocaleString()}`
}

export const tierLabel = (tier) => {
  if (!tier || tier === 'basic' || tier === 'inactive') return 'Free'
  if (tier === 'premium') return 'Premium'
  if (tier === 'pro') return 'Pro'
  if (tier === 'vip') return 'VIP'
  return String(tier).charAt(0).toUpperCase() + String(tier).slice(1)
}

export const deriveRole = (user, listingCount = 0) => {
  if (user?.isAdmin) return 'Admin'
  if (listingCount > 0) return 'Seller'
  if (user?.buyBoxCompleted) return 'Investor'
  return 'Buyer'
}

export const deriveStatus = (user, meta) => {
  const dbStatus = user?.accountStatus
  if (dbStatus === 'suspended' || dbStatus === 'paused') return dbStatus
  if (meta?.status === 'suspended') return 'suspended'
  if (meta?.status === 'paused') return 'paused'
  if (user?.dealAlertsEnabled) return 'active'
  const last = user?.updatedAt || user?.createdAt
  if (last && new Date(last) >= daysAgo(30)) return 'active'
  return 'inactive'
}

export const isVerified = (user, meta) => Boolean(
  user?.phone
  || user?.googleId
  || user?.emailVerified
  || meta?.emailVerified
  || meta?.phoneVerified
)

/** No login history is recorded yet, so never invent an IP address. */
export const displayIp = () => '—'

export const displayCountry = (user) => {
  if (user?.country) return user.country
  if (user?.location?.country) return user.location.country
  return '—'
}

export const enrichUser = (user, { listingCount = 0, tier = null, revenue = 0, meta = null } = {}) => {
  const m = meta || getUserMeta(user._id)
  const profile = m.profile || {}
  const role = profile.role || deriveRole(user, listingCount)
  const status = deriveStatus(user, m)
  // Subscription comes from the control-center / Subscription docs — never invent from localStorage.
  const subscription = tierLabel(tier)
  // Prefer API fields (adminNotes / adminTags) over any leftover browser cache.
  const tags = Array.isArray(user.adminTags) ? user.adminTags : (m.tags || [])
  const notes = user.adminNotes != null ? String(user.adminNotes) : (m.notes || '')
  return {
    ...user,
    name: profile.name || user.name,
    phone: profile.phone != null ? profile.phone : user.phone,
    email: profile.email || user.email,
    role,
    status,
    subscription,
    subscriptionTier: tier || 'basic',
    credits: 0, // wallet credits have no billing backend yet
    tempPassword: null, // never persisted client-side
    verified: isVerified(user, m),
    country: displayCountry(user),
    lastIp: user.lastLoginIp || displayIp(user._id),
    lastActive: user.lastLoginAt || user.updatedAt || user.createdAt,
    registeredAt: user.createdAt,
    listingsCount: listingCount,
    buyBoxCount: user.buyBoxCompleted ? 1 : 0,
    revenue: revenue || 0,
    meta: m,
    tags,
    notes,
  }
}
