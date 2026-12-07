import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAdminLogin, useAdminGoogleLogin } from '../hooks/useAdminQueries'
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google'
import './Login.css'

const Login = () => {
  const [credentials, setCredentials] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const loginMutation = useAdminLogin()
  const googleLoginMutation = useAdminGoogleLogin()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    
    try {
      await loginMutation.mutateAsync(credentials)
      navigate('/admin')
    } catch (err) {
      setError(err.message || 'Login failed')
    }
  }

  const handleGoogleSuccess = async (credentialResponse) => {
    setError('')
    try {
      const token = credentialResponse?.credential
      if (!token) throw new Error('Google authentication failed')
      await googleLoginMutation.mutateAsync(token)
      navigate('/admin')
    } catch (err) {
      setError(err.message || 'Google login failed')
    }
  }

  const handleChange = (e) => {
    setCredentials({
      ...credentials,
      [e.target.name]: e.target.value
    })
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <h1>OffMarket Admin</h1>
          <p>Sign in to access the admin panel</p>
        </div>
        
        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              name="email"
              value={credentials.email}
              onChange={handleChange}
              required
              placeholder="Enter your email"
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              value={credentials.password}
              onChange={handleChange}
              required
              placeholder="Enter your password"
            />
          </div>
          
          {error && (
            <div className="error-message">
              {error}
            </div>
          )}
          
          <button 
            type="submit" 
            className="login-button"
            disabled={loginMutation.isPending}
          >
            {loginMutation.isPending ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

     
        <div className="flex justify-center items-center w-full px-100">
          <GoogleOAuthProvider clientId="851212145505-cuf9u2dvcpme1kgjeqb4bcesu3ffe8vr.apps.googleusercontent.com">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => setError('Google login failed')}
              useOneTap
            />
          </GoogleOAuthProvider>
        </div>
      </div>
    </div>
  )
}

export default Login
