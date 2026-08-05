import { useState } from 'react'
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import './AdminLayout.css'

const ICONS = {
  dashboard: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </svg>
  ),
  users: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  properties: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1v-10.5z" />
    </svg>
  ),
  views: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  email: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 6-10 7L2 6" />
    </svg>
  ),
  pending: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  ),
  chats: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  ),
  menu: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  ),
  logout: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
  chevron: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  ),
  refresh: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10" />
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
    </svg>
  ),
}

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [{ path: '/admin', label: 'Dashboard', icon: 'dashboard', end: true }],
  },
  {
    label: 'User Management',
    items: [{ path: '/admin/users', label: 'All Users', icon: 'users' }],
  },
  {
    label: 'Properties Management',
    items: [
      { path: '/admin/properties', label: 'All Properties', icon: 'properties' },
      { path: '/admin/views', label: 'Property Views', icon: 'views' },
    ],
  },
  {
    label: 'Chat Management',
    items: [{ path: '/admin/chats', label: 'User Chats', icon: 'chats' }],
  },
  {
    label: 'Email Management',
    items: [{ path: '/admin/email', label: 'Email Report', icon: 'email' }],
  },
  {
    label: 'Queue Management',
    items: [{ path: '/admin/pending', label: 'Pending Queue', icon: 'pending' }],
  },
]

const PAGE_TITLES = {
  '/admin': 'Dashboard',
  '/admin/users': 'All Users',
  '/admin/properties': 'All Properties',
  '/admin/views': 'Property Views',
  '/admin/email': 'Email Report',
  '/admin/sms': 'SMS Report',
  '/admin/pending': 'Pending Queue',
  '/admin/chats': 'User Chats',
}

const AdminLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const title =
    Object.entries(PAGE_TITLES).find(([path]) =>
      path === '/admin' ? location.pathname === '/admin' : location.pathname.startsWith(path)
    )?.[1] || 'Admin'

  return (
    <div className={`admin-shell ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
      <aside className="admin-sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden>
            <span />
          </div>
          {sidebarOpen && (
            <div className="brand-copy">
              <strong>OffMarket Deals</strong>
              <span>Admin panel</span>
            </div>
          )}
          <button
            type="button"
            className="sidebar-collapse"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {ICONS.chevron}
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Admin">
          {NAV_GROUPS.map((group) => (
            <div className="sidebar-group" key={group.label}>
              {sidebarOpen && <p className="sidebar-group-label">{group.label}</p>}
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
                  title={item.label}
                >
                  <span className="sidebar-link-icon">{ICONS[item.icon]}</span>
                  {sidebarOpen && <span className="sidebar-link-label">{item.label}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          {sidebarOpen && <p className="sidebar-group-label">Settings</p>}
          <button type="button" className="sidebar-link logout" onClick={handleLogout} title="Log out">
            <span className="sidebar-link-icon">{ICONS.logout}</span>
            {sidebarOpen && <span className="sidebar-link-label">Log out</span>}
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="topbar-left">
            {!sidebarOpen && (
              <button
                type="button"
                className="topbar-menu"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
              >
                {ICONS.menu}
              </button>
            )}
            <h1>{title}</h1>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="topbar-refresh"
              onClick={() => window.location.reload()}
              aria-label="Refresh data"
            >
              {ICONS.refresh}
            </button>
            <div className="topbar-user">
              <div className="topbar-user-meta">
                <strong>{user?.name || 'Admin'}</strong>
                <span>{user?.email || 'Administrator'}</span>
              </div>
              <div className="topbar-avatar">
                {user?.imgUrl ? (
                  <img src={user.imgUrl} alt="" />
                ) : (
                  (user?.name || 'A').charAt(0).toUpperCase()
                )}
              </div>
            </div>
          </div>
        </header>

        <div className="admin-content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

export default AdminLayout
