import { useAdminUsers, useAdminProperties } from '../hooks/useAdminQueries'
import './Dashboard.css'

const Dashboard = () => {
  const { data: usersData, isLoading: usersLoading } = useAdminUsers(1, 5)
  const { data: propertiesData, isLoading: propertiesLoading } = useAdminProperties(1, 5)
  const { data: allPropertiesData, isLoading: allPropertiesLoading } = useAdminProperties(1, 1000) // Fetch more properties for view calculations

  // Calculate view statistics from all properties
  const allProperties = allPropertiesData?.data || []
  const totalViews = allProperties.reduce((sum, property) => sum + (property.totalViews || 0), 0)
  const averageViews = allProperties.length > 0 ? Math.round(totalViews / allProperties.length) : 0

  const stats = [
    {
      title: 'Total Users',
      value: usersData?.meta?.count || 0,
      icon: '👥',
      color: 'blue',
      loading: usersLoading
    },
    {
      title: 'Total Properties',
      value: propertiesData?.meta?.count || 0,
      icon: '🏠',
      color: 'green',
      loading: propertiesLoading
    },
    {
      title: 'Active Properties',
      value: propertiesData?.data?.filter(p => p.status === 'active').length || 0,
      icon: '✅',
      color: 'purple',
      loading: propertiesLoading
    },
    {
      title: 'Sold Properties',
      value: propertiesData?.data?.filter(p => p.status === 'sold').length || 0,
      icon: '💰',
      color: 'orange',
      loading: propertiesLoading
    },
    {
      title: 'Total Views',
      value: totalViews,
      icon: '👁️',
      color: 'purple',
      loading: allPropertiesLoading
    },
    {
      title: 'Average Views',
      value: averageViews,
      icon: '📊',
      color: 'green',
      loading: allPropertiesLoading
    }
  ]

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Admin Dashboard</h1>
        <p>Welcome to the OffMarket Admin Panel</p>
      </div>

      <div className="stats-grid">
        {stats.map((stat, index) => (
          <div key={index} className={`stat-card ${stat.color}`}>
            <div className="stat-icon">{stat.icon}</div>
            <div className="stat-content">
              <h3>{stat.title}</h3>
              <div className="stat-value">
                {stat.loading ? (
                  <div className="loading-skeleton"></div>
                ) : (
                  stat.value.toLocaleString()
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-content">
        <div className="content-grid">
          <div className="content-card">
            <h3>Recent Users</h3>
            <div className="recent-list">
              {usersLoading ? (
                <div className="loading-skeleton-list">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="loading-skeleton-item"></div>
                  ))}
                </div>
              ) : usersData?.data?.length > 0 ? (
                usersData.data.slice(0, 5).map((user) => (
                  <div key={user._id} className="recent-item">
                    <div className="user-avatar">
                      {user.name?.charAt(0) || '👤'}
                    </div>
                    <div className="user-info">
                      <div className="user-name">{user.name}</div>
                      <div className="user-email">{user.email}</div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="no-data">No users found</p>
              )}
            </div>
          </div>

          <div className="content-card">
            <h3>Recent Properties</h3>
            <div className="recent-list">
              {propertiesLoading ? (
                <div className="loading-skeleton-list">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="loading-skeleton-item"></div>
                  ))}
                </div>
              ) : propertiesData?.data?.length > 0 ? (
                propertiesData.data.slice(0, 5).map((property) => (
                  <div key={property._id} className="recent-item">
                    <div className="property-image">
                      {property.images && property.images[property.mainPhotoIndex || 0] ? (
                        <img 
                          src={property.images[property.mainPhotoIndex || 0]} 
                          alt={property.title}
                          onError={(e) => {
                            e.target.style.display = 'none'
                            e.target.nextSibling.style.display = 'flex'
                          }}
                        />
                      ) : null}
                      <div className="property-placeholder" style={{ display: 'none' }}>🏠</div>
                    </div>
                    <div className="property-info">
                      <div className="property-title">{property.title}</div>
                      <div className="property-location">
                        {property.location?.address?.city || 'Unknown City'}
                      </div>
                      <div className="property-price">
                        ${property.price?.toLocaleString() || 'N/A'}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="no-data">No properties found</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
