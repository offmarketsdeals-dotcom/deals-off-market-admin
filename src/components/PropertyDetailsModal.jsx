import { useState } from 'react'
import { useAdminProperty } from '../hooks/useAdminQueries'
import config from '../api/config'
import './Tables/Tables.css'

const PropertyDetailsModal = ({ propertyId, onClose }) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const { data: propertyDetails, isLoading: detailsLoading } = useAdminProperty(propertyId)

  if (!propertyId) return null

  const property = propertyDetails?.data
  const images = property?.images || []

  const handlePreviousImage = () => {
    if (images.length > 0) {
      setCurrentImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1))
    }
  }

  const handleNextImage = () => {
    if (images.length > 0) {
      setCurrentImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1))
    }
  }

  const handleOpenProperty = () => {
    if (!propertyId) return
    window.open(`${config.weburl}/property/${propertyId}`, '_blank', 'noopener,noreferrer')
  }

  const renderBody = () => {
    if (detailsLoading) {
      return <div className="loading-spinner">Loading property details...</div>
    }

    if (!property) {
      return <p className="no-data">Property details not found.</p>
    }

    return (
      <div className="property-details-container">
        {images.length > 0 && (
          <div className="property-carousel-container">
            <div className="property-carousel-image-wrapper">
              {images.length > 1 && (
                <button
                  className="carousel-button carousel-button-prev"
                  onClick={handlePreviousImage}
                  aria-label="Previous image"
                >
                  ‹
                </button>
              )}
              <img
                src={images[currentImageIndex]}
                alt={`${property.title} - Image ${currentImageIndex + 1}`}
                className="property-carousel-image"
              />
              {images.length > 1 && (
                <button
                  className="carousel-button carousel-button-next"
                  onClick={handleNextImage}
                  aria-label="Next image"
                >
                  ›
                </button>
              )}
            </div>
            {images.length > 1 && (
              <div className="carousel-indicators">
                {images.map((_, index) => (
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
              {currentImageIndex + 1} / {images.length}
            </div>
          </div>
        )}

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
                {(property.propertyStatus || 'unknown').replace('_', ' ')}
              </span>
            </div>
          </div>
        </div>

        {property.description && (
          <div className="property-details-section">
            <h4 className="property-details-subtitle">Description</h4>
            <p className="property-details-text">{property.description}</p>
          </div>
        )}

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

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content large" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Property Details</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button className="action-button ghost" onClick={handleOpenProperty}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
              Open
            </button>
            <button className="modal-close" onClick={onClose}>×</button>
          </div>
        </div>
        <div className="modal-body">{renderBody()}</div>
      </div>
    </div>
  )
}

export default PropertyDetailsModal
