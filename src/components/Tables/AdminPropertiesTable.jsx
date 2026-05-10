import { useState } from 'react'
import { useAdminProperty } from '../../hooks/useAdminQueries'
import config from '../../api/config'
import './Tables.css'

const AdminPropertiesTable = ({ properties, meta, loading, error, page, onPageChange }) => {
  const [selectedPropertyId, setSelectedPropertyId] = useState(null)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [currentImageIndex, setCurrentImageIndex] = useState(0)

  const { data: propertyDetails, isLoading: detailsLoading } = useAdminProperty(selectedPropertyId)

  const handleViewDetails = (propertyId) => {
    setSelectedPropertyId(propertyId)
    setCurrentImageIndex(0)
    setIsDialogOpen(true)
  }

  const handleOpenProperty = (propertyId) => {
    const propertyUrl = `${config.weburl}/property/${propertyId}`
    window.open(propertyUrl, '_blank', 'noopener,noreferrer')
  }

  const handleCloseDialog = () => {
    setIsDialogOpen(false)
    setSelectedPropertyId(null)
    setCurrentImageIndex(0)
  }

  const handlePreviousImage = () => {
    if (propertyDetails?.data?.images && propertyDetails.data.images.length > 0) {
      setCurrentImageIndex((prev) => 
        prev === 0 ? propertyDetails.data.images.length - 1 : prev - 1
      )
    }
  }

  const handleNextImage = () => {
    if (propertyDetails?.data?.images && propertyDetails.data.images.length > 0) {
      setCurrentImageIndex((prev) => 
        prev === propertyDetails.data.images.length - 1 ? 0 : prev + 1
      )
    }
  }

  const renderPropertyDetails = () => {
    if (detailsLoading) {
      return <div className="loading-spinner">Loading property details...</div>
    }

    if (!propertyDetails?.data) {
      return <p className="no-data">Property details not found.</p>
    }

    const property = propertyDetails.data

    return (
      <div className="property-details-container">
        {/* Image Carousel */}
        {property.images && property.images.length > 0 && (
          <div className="property-carousel-container">
            <div className="property-carousel-image-wrapper">
              <button 
                className="carousel-button carousel-button-prev" 
                onClick={handlePreviousImage}
                aria-label="Previous image"
              >
                ‹
              </button>
              <img 
                src={property.images[currentImageIndex]} 
                alt={`${property.title} - Image ${currentImageIndex + 1}`}
                className="property-carousel-image"
              />
              <button 
                className="carousel-button carousel-button-next" 
                onClick={handleNextImage}
                aria-label="Next image"
              >
                ›
              </button>
            </div>
            {property.images.length > 1 && (
              <div className="carousel-indicators">
                {property.images.map((_, index) => (
                  <button
                    key={index}
                    className={`carousel-dot ${index === currentImageIndex ? 'active' : ''}`}
                    onClick={() => setCurrentImageIndex(index)}
                    aria-label={`Go to image ${index + 1}`}
                  />
                ))}
              </div>
            )}
            <div className="carousel-counter">
              {currentImageIndex + 1} / {property.images.length}
            </div>
          </div>
        )}

        {/* Title and Basic Info */}
        <div className="property-details-section">
          <h3 className="property-details-title">{property.title || 'No Title'}</h3>
          <div className="property-details-stats">
            <div className="stat-item">
              <span className="stat-label">Price:</span>
              <span className="stat-value">{property.price ? `$${property.price.toLocaleString()}` : 'N/A'}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Bedrooms:</span>
              <span className="stat-value">{property.bedrooms ?? 'N/A'}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Bathrooms:</span>
              <span className="stat-value">{property.bathrooms ?? 'N/A'}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Area:</span>
              <span className="stat-value">{property.area ? `${property.area} sq ft` : 'N/A'}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Status:</span>
              <span className={`status-badge ${property.propertyStatus || 'unknown'}`}>
                {property.propertyStatus || 'Unknown'}
              </span>
            </div>
          </div>
        </div>

        {/* Description */}
        {property.description && (
          <div className="property-details-section">
            <h4 className="property-details-subtitle">Description</h4>
            <p className="property-details-text">{property.description}</p>
          </div>
        )}

        {/* Location */}
        {property.location && (
          <div className="property-details-section">
            <h4 className="property-details-subtitle">Location</h4>
            <div className="property-details-text">
              {property.location.address ? (
                <div>
                  <p><strong>Street:</strong> {property.location.address.streetAddress || 'N/A'}</p>
                  <p><strong>City:</strong> {property.location.address.city || 'N/A'}</p>
                  <p><strong>State:</strong> {property.location.address.state || 'N/A'}</p>
                  <p><strong>ZIP Code:</strong> {property.location.address.zipCode || 'N/A'}</p>
                  <p><strong>Country:</strong> {property.location.address.country || 'N/A'}</p>
                </div>
              ) : (
                <p>No address information available</p>
              )}
            </div>
          </div>
        )}

        {/* Additional Details */}
        <div className="property-details-section">
          <h4 className="property-details-subtitle">Additional Details</h4>
          <div className="property-details-grid">
            {property.condition && (
              <div className="detail-item">
                <span className="detail-label">Condition:</span>
                <span className="detail-value">{property.condition}</span>
              </div>
            )}
            {property.status && (
              <div className="detail-item">
                <span className="detail-label">Occupancy:</span>
                <span className="detail-value">{property.status}</span>
              </div>
            )}
            {property.yearBuilt && (
              <div className="detail-item">
                <span className="detail-label">Year Built:</span>
                <span className="detail-value">{property.yearBuilt}</span>
              </div>
            )}
            {property.propertyType?.name && (
              <div className="detail-item">
                <span className="detail-label">Property Type:</span>
                <span className="detail-value">{property.propertyType.name}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }
  if (loading && properties.length === 0) {
    return (
      <div className="table-loading">
        <div className="loading-spinner">Loading properties...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="error-message">
        Error: {error.message || 'Failed to load properties'}
      </div>
    )
  }

  return (
    <>
    <div className="table-container">
      <div className="table-header">
        <h3>Properties ({meta.count})</h3>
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
            {properties.length > 0 ? (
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
                    <div className="view-count">
                      <span className="view-icon">👁️</span>
                      <span className="view-number">{property.totalViews || 0}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`status-badge ${property.status || 'unknown'}`}>
                      {property.status || 'Unknown'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        className="action-button primary"
                        onClick={() => handleViewDetails(property._id)}
                      >
                        👁️ View Details
                      </button>
                      <button
                        className="action-button primary"
                        onClick={() => handleOpenProperty(property._id)}
                      >
                        🔗 Open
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

    {/* Property Details Modal */}
    {isDialogOpen && (
      <div className="modal-overlay" onClick={handleCloseDialog}>
        <div className="modal-content large" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3>Property Details</h3>
            <button className="modal-close" onClick={handleCloseDialog}>×</button>
          </div>
          <div className="modal-body">
            {renderPropertyDetails()}
          </div>
        </div>
      </div>
    )}
    </>
  )
}

export default AdminPropertiesTable
