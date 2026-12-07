import { useState } from 'react'
import { useAdminAuth } from '../../hooks/useAdminQueries'
import './SocialMediaForm.css'

const SocialMediaForm = () => {
  const { data: userData, refetch } = useAdminAuth()
  const [formData, setFormData] = useState({
    facebookLink: userData?.data?.facebookLink || '',
    instagramLink: userData?.data?.instagramLink || ''
  })
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      // This would be the API call to update user profile
      // const response = await apiService.updateProfile(formData)
      
      // For now, we'll simulate the API call
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      setMessage('Social media links updated successfully!')
      refetch() // Refresh user data
    } catch (error) {
      setMessage('Failed to update social media links. Please try again.')
      console.error('Error updating profile:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="social-media-form">
      <div className="form-header">
        <h3>Social Media Links</h3>
        <p>Add your Facebook and Instagram profiles to connect with other users</p>
      </div>

      <form onSubmit={handleSubmit} className="social-form">
        <div className="form-group">
          <label htmlFor="facebookLink">
            <span className="social-icon">📘</span>
            Facebook Profile URL
          </label>
          <input
            type="url"
            id="facebookLink"
            name="facebookLink"
            value={formData.facebookLink}
            onChange={handleInputChange}
            placeholder="https://facebook.com/yourusername"
            className="social-input"
          />
        </div>

        <div className="form-group">
          <label htmlFor="instagramLink">
            <span className="social-icon">📷</span>
            Instagram Profile URL
          </label>
          <input
            type="url"
            id="instagramLink"
            name="instagramLink"
            value={formData.instagramLink}
            onChange={handleInputChange}
            placeholder="https://instagram.com/yourusername"
            className="social-input"
          />
        </div>

        {message && (
          <div className={`message ${message.includes('success') ? 'success' : 'error'}`}>
            {message}
          </div>
        )}

        <button 
          type="submit" 
          className="save-button"
          disabled={loading}
        >
          {loading ? 'Saving...' : 'Save Social Links'}
        </button>
      </form>

      <div className="current-links">
        <h4>Current Social Links</h4>
        <div className="links-display">
          {userData?.data?.facebookLink ? (
            <a 
              href={userData.data.facebookLink} 
              target="_blank" 
              rel="noopener noreferrer"
              className="current-link facebook"
            >
              📘 Facebook Profile
            </a>
          ) : (
            <span className="no-link">No Facebook link added</span>
          )}
          
          {userData?.data?.instagramLink ? (
            <a 
              href={userData.data.instagramLink} 
              target="_blank" 
              rel="noopener noreferrer"
              className="current-link instagram"
            >
              📷 Instagram Profile
            </a>
          ) : (
            <span className="no-link">No Instagram link added</span>
          )}
        </div>
      </div>
    </div>
  )
}

export default SocialMediaForm
