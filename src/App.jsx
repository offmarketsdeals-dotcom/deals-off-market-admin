import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import AdminLayout from './components/Layout/AdminLayout'
import Dashboard from './pages/Dashboard'
import AdminUsers from './pages/AdminUsers'
import AdminBuyBoxes from './pages/AdminBuyBoxes'
import AdminUserProfile from './pages/AdminUserProfile'
import AdminProperties from './pages/AdminProperties'
import AdminPropertyInsights from './pages/AdminPropertyInsights'
import AdminViews from './pages/AdminViews'
import AdminEmailActivity from './pages/AdminEmailActivity'
import AdminCampaigns from './pages/AdminCampaigns'
import AdminSmsOverview from './pages/AdminSmsOverview'
import AdminSmsCampaigns from './pages/AdminSmsCampaigns'
import AdminSmsLogs from './pages/AdminSmsLogs'
import AdminSmsRecipients from './pages/AdminSmsRecipients'
import AdminPendingQueue from './pages/AdminPendingQueue'
import AdminChats from './pages/AdminChats'
import AdminPlaceholder from './pages/AdminPlaceholder'
import Login from './pages/Login'
import { NAV_SECTIONS } from './components/Layout/navConfig'
import './App.css'

const comingSoonRoutes = NAV_SECTIONS.flatMap((section) =>
  section.items.filter((item) => item.comingSoon)
)

function App() {
  const { isAuthenticated, loading } = useAuth()

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        background: '#f5f7fa'
      }}>
        <div style={{ fontSize: '1.2rem', color: '#6b7280' }}>Loading...</div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  return (
    <Routes>
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="users/:userId" element={<AdminUserProfile />} />
        <Route path="buyboxes" element={<AdminBuyBoxes />} />
        <Route path="properties" element={<AdminProperties />} />
        <Route path="properties/:propertyId/insights" element={<AdminPropertyInsights />} />
        <Route path="views" element={<AdminViews />} />
        <Route path="email" element={<AdminEmailActivity />} />
        <Route path="campaigns" element={<AdminCampaigns />} />
        <Route path="sms" element={<AdminSmsOverview />} />
        <Route path="sms/campaigns" element={<AdminSmsCampaigns />} />
        <Route path="sms/logs" element={<AdminSmsLogs />} />
        <Route path="sms/recipients" element={<AdminSmsRecipients />} />
        <Route path="pending" element={<AdminPendingQueue />} />
        <Route path="chats" element={<AdminChats />} />
        {comingSoonRoutes.map((item) => (
          <Route
            key={item.path}
            path={item.path.replace(/^\/admin\//, '')}
            element={<AdminPlaceholder />}
          />
        ))}
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
      <Route path="/login" element={<Navigate to="/admin" replace />} />
      <Route path="/" element={<Navigate to="/admin" replace />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  )
}

export default App
