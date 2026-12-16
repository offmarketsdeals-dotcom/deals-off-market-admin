/**
 * Admin sidebar navigation.
 * Add a new page later by appending an item to a section's `items` array
 * (and a matching route in App.jsx). No sidebar redesign required.
 *
 * Item shape:
 *   { path, label, icon, search?, end?, comingSoon? }
 * Section shape:
 *   { id, label, icon, items: Item[] }
 */

export const DASHBOARD_ITEM = {
  path: '/admin',
  label: 'Dashboard',
  icon: 'dashboard',
  end: true,
}

export const NAV_SECTIONS = [
  {
    id: 'users',
    label: 'Users',
    icon: 'users',
    items: [
      { path: '/admin/users', label: 'All Users', icon: 'users', defaultOf: ['role', 'filter', 'buyBox'] },
      { path: '/admin/users', search: '?role=Seller', label: 'Sellers', icon: 'sellers' },
      { path: '/admin/users', search: '?filter=subscribers', label: 'Subscribers', icon: 'star' },
      { path: '/admin/buyboxes', label: 'Buy Boxes', icon: 'target' },
    ],
  },
  {
    id: 'properties',
    label: 'Properties',
    icon: 'properties',
    items: [
      { path: '/admin/properties', label: 'All Properties', icon: 'properties', defaultOf: ['status'] },
      { path: '/admin/views', label: 'Property Views', icon: 'views' },
      { path: '/admin/pending', label: 'Pending Approvals', icon: 'pending' },
      { path: '/admin/properties', search: '?status=sold', label: 'Sold Properties', icon: 'sold' },
    ],
  },
  {
    id: 'communication',
    label: 'Communication',
    icon: 'chats',
    items: [
      { path: '/admin/chats', label: 'User Chats', icon: 'chats' },
      { path: '/admin/campaigns', label: 'Email Campaigns', icon: 'campaign' },
      { path: '/admin/email', label: 'Email Activity', icon: 'email' },
      { path: '/admin/sms', label: 'SMS Overview', icon: 'sms', end: true },
      { path: '/admin/sms/campaigns', label: 'SMS Campaigns', icon: 'campaign' },
      { path: '/admin/sms/logs', label: 'SMS Logs', icon: 'sms' },
      { path: '/admin/sms/recipients', label: 'SMS Recipients', icon: 'users' },
    ],
  },
]

export const itemTo = (item) =>
  item.search ? { pathname: item.path, search: item.search } : item.path

export const isItemActive = (item, location) => {
  const { pathname, search } = location
  const loc = new URLSearchParams(search)

  if (item.end) return pathname === item.path

  const pathMatches =
    pathname === item.path || pathname.startsWith(`${item.path}/`)

  if (!pathMatches) return false

  if (item.search) {
    const want = new URLSearchParams(item.search)
    return [...want.entries()].every(([key, value]) => loc.get(key) === value)
  }

  if (item.defaultOf?.length) {
    const hasSiblingFilter = item.defaultOf.some((key) => loc.has(key))
    if (hasSiblingFilter) return false
  }

  return true
}

export const sectionContainsPath = (section, location) =>
  section.items.some((item) => {
    const { pathname } = location
    if (item.end) return pathname === item.path
    return pathname === item.path || pathname.startsWith(`${item.path}/`)
  })

export const getPageTitle = (location) => {
  if (location.pathname === DASHBOARD_ITEM.path) return DASHBOARD_ITEM.label

  for (const section of NAV_SECTIONS) {
    const match = section.items.find((item) => isItemActive(item, location))
    if (match) return match.label
  }

  if (location.pathname.startsWith('/admin/users/')) return 'User Profile'
  if (location.pathname.includes('/insights')) return 'Buyer Intelligence'

  return 'Admin'
}
