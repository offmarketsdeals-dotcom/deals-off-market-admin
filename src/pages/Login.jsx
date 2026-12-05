import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAdminLogin, useAdminGoogleLogin } from '../hooks/useAdminQueries'
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google'
import './Login.css'

const LogoMark = () => (
  <span className="lg-logo" aria-hidden="true">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
      <path d="M12 3 21 12 12 21 3 12z" />
      <path d="M12 8l4 4-4 4-4-4z" />
    </svg>
  </span>
)

const FEATURES = [
  { title: 'Listings and approvals', text: 'Review new properties and keep the marketplace clean.' },
  { title: 'Buyers and Buy Boxes', text: 'See who is buying, where, and which listings match.' },
  { title: 'Conversations and campaigns', text: 'Answer chats, send emails and SMS from one place.' },
]

const Login = () => {
  const [credentials, setCredentials] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
    <div className="lg-page">
      <aside className="lg-brand" aria-hidden="false">
        <div className="lg-brand-top">
          <LogoMark />
          <span className="lg-brand-name">OffMarket Deals</span>
        </div>
        <div className="lg-brand-body">
          <h2>Run the marketplace from one calm workspace.</h2>
          <ul>
            {FEATURES.map((f) => (
              <li key={f.title}>
                <span className="lg-dot" aria-hidden="true" />
                <div>
                  <strong>{f.title}</strong>
                  <span>{f.text}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="lg-brand-foot">Admin panel · authorised team members only</p>
      </aside>

      <main className="lg-main">
        <div className="lg-card">
          <div className="lg-mobile-brand">
            <LogoMark />
            <span>OffMarket Deals</span>
          </div>
          <h1>Welcome back</h1>
          <p className="lg-sub">Sign in to open the admin panel.</p>

          <form onSubmit={handleSubmit} className="lg-form" noValidate={false}>
            <div className="lg-field">
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                name="email"
                value={credentials.email}
                onChange={handleChange}
                required
                autoComplete="username"
                placeholder="you@company.com"
              />
            </div>

            <div className="lg-field">
              <label htmlFor="password">Password</label>
              <div className="lg-pass">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  name="password"
                  value={credentials.password}
                  onChange={handleChange}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="lg-eye"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 3l18 18" /><path d="M10.6 6.2A9.9 9.9 0 0 1 12 6c5 0 9 6 9 6a15 15 0 0 1-3.2 3.7" /><path d="M6.4 7.7C4 9.4 3 12 3 12s4 6 9 6c1.4 0 2.7-.4 3.8-1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12s4-6 9-6 9 6 9 6-4 6-9 6-9-6-9-6z" /><circle cx="12" cy="12" r="3" /></svg>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="lg-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="lg-submit" disabled={loginMutation.isPending}>
              {loginMutation.isPending ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="lg-divider"><span>or</span></div>

          <div className="lg-google">
            <GoogleOAuthProvider clientId="851212145505-cuf9u2dvcpme1kgjeqb4bcesu3ffe8vr.apps.googleusercontent.com">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setError('Google login failed')}
                useOneTap
                width="320"
                shape="pill"
                text="continue_with"
              />
            </GoogleOAuthProvider>
          </div>
        </div>
      </main>
    </div>
  )
}

export default Login
