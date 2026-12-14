export const fmtDate = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export const fmtDateTime = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export const fmtClock = (d) => {
  if (!d) return ''
  return new Date(d).toLocaleString('en-US', { hour: 'numeric', minute: '2-digit' })
}

// "5 days ago" for recent items, absolute date-time for older ones
export const ago = (d) => {
  if (!d) return '—'
  const diff = Date.now() - new Date(d).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  return fmtDateTime(d)
}

// Message-list time: today -> clock, yesterday -> "Yesterday", else "Oct 20"
export const listTime = (d) => {
  if (!d) return ''
  const dt = new Date(d)
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (dt.getTime() >= startToday) return fmtClock(dt)
  if (dt.getTime() >= startToday - 86400000) return 'Yesterday'
  return dt.toLocaleString('en-US', { month: 'short', day: 'numeric' })
}

export const money0 = (n) => (n == null || Number.isNaN(Number(n)) ? '—' : `$${Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 })}`)

export const money2 = (n) => `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const initials = (name) => {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

const AV_COLORS = ['#B68A37', '#C9788A', '#6B8FD0', '#4E9A5B', '#8B6FC0', '#D2864A']
export const avatarColor = (seed) => {
  const s = String(seed || '')
  let h = 0
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return AV_COLORS[h % AV_COLORS.length]
}

export const LISTING_LABEL = {
  active: 'Active',
  pending: 'Pending',
  under_contract: 'Under Contract',
  sold: 'Sold',
  inactive: 'Inactive',
}
