import { useState } from 'react';
import { useAdminUserBuybox } from '../hooks/useAdminQueries';
import './AdminBuyBoxView.css';

const AdminBuyBoxView = ({ userId, userName }) => {
  const [isOpen, setIsOpen] = useState(false);
  const { data: buyboxData, isLoading, error } = useAdminUserBuybox(userId);

  const buybox = buyboxData?.data;

  const handleOpen = () => {
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  return (
    <>
      <button 
        className="buybox-button"
        onClick={handleOpen}
        title="View Buy Box Preferences"
      >
        🛒 View
      </button>

      {isOpen && (
        <div className="modal-overlay" onClick={handleClose}>
          <div className="modal-content buybox-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Buy Box - {userName}</h3>
              <button className="modal-close" onClick={handleClose}>×</button>
            </div>
            <div className="modal-body">
              {isLoading ? (
                <div className="loading-spinner">Loading buy box preferences...</div>
              ) : error ? (
                <div className="error-message">
                  {error.message || 'Failed to load buy box preferences'}
                </div>
              ) : buybox ? (
                <div className="buybox-content">
                  <div className="buybox-section">
                    <h4>📍 Location Preferences</h4>
                    <div className="preference-grid">
                      {buybox.locations && buybox.locations.length > 0 ? (
                        <div className="preference-item">
                          <span className="preference-label">Locations:</span>
                          <span className="preference-value">
                            {buybox.locations.map((location, index) => (
                              <div key={index}>
                                {location.address?.city && location.address?.state 
                                  ? `${location.address.city}, ${location.address.state}`
                                  : location.address?.city || location.address?.state || 'Location'
                                }
                              </div>
                            ))}
                          </span>
                        </div>
                      ) : (
                        <div className="preference-item">
                          <span className="preference-label">Locations:</span>
                          <span className="no-preference">Not specified</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="buybox-section">
                    <h4>🏠 Property Preferences</h4>
                    <div className="preference-grid">
                      {buybox.propertyType && buybox.propertyType.length > 0 ? (
                        <div className="preference-item">
                          <span className="preference-label">Property Types:</span>
                          <span className="preference-value">
                            {buybox.propertyType.join(', ')}
                          </span>
                        </div>
                      ) : (
                        <div className="preference-item">
                          <span className="preference-label">Property Types:</span>
                          <span className="no-preference">Not specified</span>
                        </div>
                      )}
                      
                      {buybox.beds ? (
                        <div className="preference-item">
                          <span className="preference-label">Bedrooms:</span>
                          <span className="preference-value">
                            {buybox.beds}
                          </span>
                        </div>
                      ) : (
                        <div className="preference-item">
                          <span className="preference-label">Bedrooms:</span>
                          <span className="no-preference">Not specified</span>
                        </div>
                      )}
                      
                      {buybox.bath ? (
                        <div className="preference-item">
                          <span className="preference-label">Bathrooms:</span>
                          <span className="preference-value">
                            {buybox.bath}
                          </span>
                        </div>
                      ) : (
                        <div className="preference-item">
                          <span className="preference-label">Bathrooms:</span>
                          <span className="no-preference">Not specified</span>
                        </div>
                      )}
                      
                      {(buybox.minSqFeet || buybox.maxSqFeet) ? (
                        <>
                          {buybox.minSqFeet && (
                            <div className="preference-item">
                              <span className="preference-label">Min Sq Ft:</span>
                              <span className="preference-value">
                                {buybox.minSqFeet.toLocaleString()} sq ft
                              </span>
                            </div>
                          )}
                          {buybox.maxSqFeet && (
                            <div className="preference-item">
                              <span className="preference-label">Max Sq Ft:</span>
                              <span className="preference-value">
                                {buybox.maxSqFeet.toLocaleString()} sq ft
                              </span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="preference-item">
                          <span className="preference-label">Square Footage:</span>
                          <span className="no-preference">Not specified</span>
                        </div>
                      )}
                      
                      {buybox.status ? (
                        <div className="preference-item">
                          <span className="preference-label">Status:</span>
                          <span className="preference-value">
                            {buybox.status}
                          </span>
                        </div>
                      ) : (
                        <div className="preference-item">
                          <span className="preference-label">Status:</span>
                          <span className="no-preference">Not specified</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="buybox-section">
                    <h4>💰 Budget Preferences</h4>
                    <div className="preference-grid">
                      {buybox.minPrice || buybox.maxPrice ? (
                        <>
                          {buybox.minPrice && (
                            <div className="preference-item">
                              <span className="preference-label">Min Price:</span>
                              <span className="preference-value">
                                ${buybox.minPrice.toLocaleString()}
                              </span>
                            </div>
                          )}
                          {buybox.maxPrice && (
                            <div className="preference-item">
                              <span className="preference-label">Max Price:</span>
                              <span className="preference-value">
                                ${buybox.maxPrice.toLocaleString()}
                              </span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="preference-item">
                          <span className="preference-label">Budget:</span>
                          <span className="no-preference">Not specified</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="buybox-section">
                    <h4>📅 Property Year Preferences</h4>
                    <div className="preference-grid">
                      {(buybox.minYear || buybox.maxYear) ? (
                        <>
                          {buybox.minYear && (
                            <div className="preference-item">
                              <span className="preference-label">Min Year:</span>
                              <span className="preference-value">
                                {buybox.minYear}
                              </span>
                            </div>
                          )}
                          {buybox.maxYear && (
                            <div className="preference-item">
                              <span className="preference-label">Max Year:</span>
                              <span className="preference-value">
                                {buybox.maxYear}
                              </span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="preference-item">
                          <span className="preference-label">Property Year:</span>
                          <span className="no-preference">Not specified</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="no-buybox">
                  <div className="no-buybox-icon">🛒</div>
                  <h4>No Buy Box Preferences</h4>
                  <p>This user hasn't set up their buy box preferences yet.</p>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="button secondary" onClick={handleClose}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AdminBuyBoxView;
