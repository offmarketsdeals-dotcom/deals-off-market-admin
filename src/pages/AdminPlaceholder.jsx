import { useLocation } from 'react-router-dom'
import { getPageTitle } from '../components/Layout/navConfig'
import './AdminPages.css'

const AdminPlaceholder = () => {
  const location = useLocation()
  const title = getPageTitle(location)

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1>{title}</h1>
          <p>This page is in the sidebar so it is ready to wire up without changing the menu layout.</p>
        </div>
      </div>

      <div className="ap-placeholder">
        <strong>{title}</strong>
        <span>Live data for this section has not been connected yet.</span>
      </div>
    </div>
  )
}

export default AdminPlaceholder
