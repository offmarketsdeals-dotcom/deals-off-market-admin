import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import config from '../../api/config'
import PropertyDetailsModal from '../PropertyDetailsModal'
import './Tables.css'

const EyeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

const ExternalIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
)

const AdminPropertiesTable = ({ properties, meta, loading, error, page, onPageChange }) => {
  const navigate = useNavigate()
  const [selectedPropertyId, setSelectedPropertyId] = useState(null)

  const handleInsights = (propertyId, tab = 'views') => {
    navigate(`/admin/properties/${propertyId}/insights?tab=${tab}`)
  }

  const handleOpenProperty = (propertyId) => {
    window.open(`${config.weburl}/property/${propertyId}`, '_blank', 'noopener,noreferrer')
  }

  if (error) {
    return (
      <div className="error-message">
        Error: {error.message || 'Failed to load properties'}
      </div>
    )
  }

  const showSkeleton = loading && properties.length === 0
  const from = properties.length === 0 ? 0 : (page - 1) * 10 + 1
  const to = (page - 1) * 10 + properties.length

  return (
    <>
      <div className="table-container properties-table-card">
        <div className="table-header">
          <div>
            <h3>All Properties</h3>
            <p className="table-subtitle">
              Showing {from}-{to} of {meta.count.toLocaleString()}
            </p>
          </div>
          <span className="table-count-badge">{meta.count.toLocaleString()}</span>
        </div>

        <div className="table-wrapper">
          <table className="admin-table properties-table">
            <thead>
              <tr>
                <th>Property</th>
                <th>Location</th>
                <th>Price</th>
                <th>Beds / Baths</th>
                <th>Views</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {showSkeleton ? (
                [...Array(6)].map((_, i) => (
                  <tr key={i}>
                    <td>
                      <div className="property-cell">
                        <div className="skeleton-cell thumb" />
                        <div style={{ flex: 1 }}>
                          <div className="skeleton-cell" style={{ width: 160, marginBottom: 8 }} />
                          <div className="skeleton-cell" style={{ width: 90 }} />
                        </div>
                      </div>
                    </td>
                    <td><div className="skeleton-cell" style={{ width: 90 }} /></td>
                    <td><div className="skeleton-cell" style={{ width: 80 }} /></td>
                    <td><div className="skeleton-cell" style={{ width: 60 }} /></td>
                    <td><div className="skeleton-cell" style={{ width: 40 }} /></td>
                    <td><div className="skeleton-cell" style={{ width: 70 }} /></td>
                    <td><div className="skeleton-cell" style={{ width: 140 }} /></td>
                  </tr>
                ))
              ) : properties.length > 0 ? (
                properties.map((property) => {
                  const img = property.images?.[property.mainPhotoIndex || 0]
                  const city = property.location?.address?.city || ''
                  const state = property.location?.address?.state || ''
                  const location = [city, state].filter(Boolean).join(', ') || '—'
                  const status = property.propertyStatus || 'unknown'

                  return (
                    <tr key={property._id}>
                      <td>
                        <div className="property-cell">
                          <div className="property-image lg">
                            {img ? (
                              <img
                                src={img}
                                alt={property.title || 'Property'}
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none'
                                  const ph = e.currentTarget.nextElementSibling
                                  if (ph) ph.style.display = 'flex'
                                }}
                              />
                            ) : null}
                            <div
                              className="property-placeholder"
                              style={{ display: img ? 'none' : 'flex' }}
                            >
                              —
                            </div>
                          </div>
                          <div className="property-cell-text">
                            <button
                              type="button"
                              className="property-title-link"
                              onClick={() => handleInsights(property._id)}
                            >
                              {property.title || 'Untitled listing'}
                            </button>
                            <span className="property-meta">
                              #{String(property._id).slice(-6)}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="muted-cell">{location}</span>
                      </td>
                      <td>
                        <span className="price-cell">
                          {property.price != null ? `$${Number(property.price).toLocaleString()}` : '—'}
                        </span>
                      </td>
                      <td>
                        <span className="muted-cell">
                          {property.bedrooms ?? '—'} / {property.bathrooms ?? '—'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="views-chip"
                          onClick={() => handleInsights(property._id, 'views')}
                          title="See who viewed this property"
                        >
                          <EyeIcon />
                          {(property.totalViews || 0).toLocaleString()}
                        </button>
                      </td>
                      <td>
                        <span className={`status-pill-sm prop-${status}`}>
                          {status.replace('_', ' ')}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="action-button primary"
                            onClick={() => handleInsights(property._id)}
                          >
                            <EyeIcon />
                            Insights
                          </button>
                          <button
                            type="button"
                            className="action-button ghost"
                            onClick={() => setSelectedPropertyId(property._id)}
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            className="action-button ghost icon-only"
                            onClick={() => handleOpenProperty(property._id)}
                            title="Open on marketplace"
                          >
                            <ExternalIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={7} className="no-data">
                    No properties match your filters.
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
          onClose={() => setSelectedPropertyId(null)}
        />
      )}
    </>
  )
}

export default AdminPropertiesTable
