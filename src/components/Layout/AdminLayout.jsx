import { useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import './AdminLayout.css'

const AdminLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const menuItems = [
    { path: '/admin', label: 'Dashboard', icon: '📊' },
    { path: '/admin/users', label: 'All Users', icon: '👥' },
    { path: '/admin/properties', label: 'All Properties', icon: '🏠' },
    { path: '/admin/views', label: 'Property Views', icon: '👁' },
    { path: '/admin/email', label: 'Email Report', icon: '✉️' },
    { path: '/admin/pending', label: 'Pending Queue', icon: '🟠' },
    { path: '/admin/chats', label: 'User Chats', icon: '💬' },
  ]

  return (
    <div className="admin-layout">
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <h2 style={{ opacity: sidebarOpen ? 1 : 0 }}>OffMarket Admin</h2>
          <button 
            className="toggle-btn"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? '←' : '→'}
          </button>
        </div>
        
        <nav className="sidebar-nav">
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => 
                `nav-item ${isActive ? 'active' : ''}`
              }
            >
              <span className="nav-icon">{item.icon}</span>
              {sidebarOpen && <span className="nav-label">{item.label}</span>}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <main className={`main-content ${sidebarOpen ? 'open' : 'closed'}`}>
        <header className="top-header">
          <div className="header-left">
            {!sidebarOpen && (
              <button 
                className="open-sidebar-btn"
                onClick={() => setSidebarOpen(true)}
                title="Open Sidebar"
              >
                ☰
              </button>
            )}
            <h1>Admin Panel</h1>
          </div>
          <div className="header-right">
            <div className="user-menu">
              <span>{user?.name || 'Admin User'}</span>
              <div className="user-avatar">
                {user?.imgUrl ? (
                  <img src={user.imgUrl} alt={user.name} />
                ) : (
                  user?.name?.charAt(0) || '👤'
                )}
              </div>
              <button className="logout-button" onClick={handleLogout}>
                Logout
              </button>
            </div>
          </div>
        </header>
        
        <div className="content-area">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

export default AdminLayout

