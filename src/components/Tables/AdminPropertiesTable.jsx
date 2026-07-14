import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import config from '../../api/config'
import PropertyDetailsModal from '../PropertyDetailsModal'
import './Tables.css'

const AdminPropertiesTable = ({ properties, meta, loading, error, page, onPageChange }) => {
  const navigate = useNavigate()
  const [selectedPropertyId, setSelectedPropertyId] = useState(null)

  const handleViewDetails = (propertyId) => {
    setSelectedPropertyId(propertyId)
  }

  const handleOpenProperty = (propertyId) => {
    const propertyUrl = `${config.weburl}/property/${propertyId}`
    window.open(propertyUrl, '_blank', 'noopener,noreferrer')
  }

  const handleInsights = (propertyId, tab = 'views') => {
    navigate(`/admin/properties/${propertyId}/insights?tab=${tab}`)
  }

  const handleCloseDialog = () => {
    setSelectedPropertyId(null)
  }

  if (error) {
    return (
      <div className="error-message">
        Error: {error.message || 'Failed to load properties'}
      </div>
    )
  }

  const showSkeleton = loading && properties.length === 0

  return (
    <>
    <div className="table-container">
      <div className="table-header">
        <h3>Properties</h3>
        <span className="table-count-badge">{meta.count}</span>
      </div>
      
      <div className="table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Image</th>
              <th>Title</th>
              <th>City</th>
              <th>Price</th>
              <th>Bedrooms</th>
              <th>Bathrooms</th>
              <th>Views</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {showSkeleton ? (
              [...Array(6)].map((_, i) => (
                <tr key={i}>
                  <td><div className="skeleton-cell" style={{ width: 20 }} /></td>
                  <td><div className="skeleton-cell thumb" /></td>
                  <td><div className="skeleton-cell" style={{ width: 160 }} /></td>
                  <td><div className="skeleton-cell" style={{ width: 90 }} /></td>
                  <td><div className="skeleton-cell" style={{ width: 80 }} /></td>
                  <td><div className="skeleton-cell" style={{ width: 40 }} /></td>
                  <td><div className="skeleton-cell" style={{ width: 40 }} /></td>
                  <td><div className="skeleton-cell" style={{ width: 50 }} /></td>
                  <td><div className="skeleton-cell" style={{ width: 70 }} /></td>
                  <td><div className="skeleton-cell" style={{ width: 140 }} /></td>
                </tr>
              ))
            ) : properties.length > 0 ? (
              properties.map((property, idx) => (
                <tr key={property._id}>
                  <td>{(page - 1) * 10 + idx + 1}</td>
                  <td>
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
                  </td>
                  <td className="property-title">{property.title || '-'}</td>
                  <td>{property.location?.address?.city || '-'}</td>
                  <td className="property-price">
                    {property.price ? `$${property.price.toLocaleString()}` : '-'}
                  </td>
                  <td>{property.bedrooms ?? '-'}</td>
                  <td>{property.bathrooms ?? '-'}</td>
                  <td>
                    <button
                      type="button"
                      className="view-count"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
                      onClick={() => handleInsights(property._id, 'views')}
                      title="See who viewed this property"
                    >
                      <span className="view-icon">👁️</span>
                      <span className="view-number">{property.totalViews || 0}</span>
                    </button>
                  </td>
                  <td>
                    <span className={`status-badge ${property.propertyStatus || 'unknown'}`}>
                      {(property.propertyStatus || 'unknown').replace('_', ' ')}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        className="action-button primary"
                        onClick={() => handleInsights(property._id)}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                        Insights
                      </button>
                      <button
                        className="action-button ghost"
                        onClick={() => handleViewDetails(property._id)}
                      >
                        Details
                      </button>
                      <button
                        className="action-button ghost"
                        onClick={() => handleOpenProperty(property._id)}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                          <polyline points="15 3 21 3 21 9" />
                          <line x1="10" y1="14" x2="21" y2="3" />
                        </svg>
                        Open
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={10} className="no-data">
                  No properties found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {meta.pages > 1 && (
        <div className="table-pagination">
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={page === 1}
            className="pagination-button"
          >
            Previous
          </button>
          
          <div className="pagination-info">
            Page {page} of {meta.pages}
          </div>
          
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page === meta.pages}
            className="pagination-button"
          >
            Next
          </button>
        </div>
        )}
    </div>

    {selectedPropertyId && (
      <PropertyDetailsModal
        propertyId={selectedPropertyId}
        onClose={handleCloseDialog}
      />
    )}
    </>
  )
}

export default AdminPropertiesTable
