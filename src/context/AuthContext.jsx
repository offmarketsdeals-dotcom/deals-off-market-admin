import { createContext, useContext, useState, useEffect } from 'react'
import { useAdminAuth, useAdminLogout } from '../hooks/useAdminQueries'

const AuthContext = createContext()

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const hasToken = Boolean(localStorage.getItem('token'))
  const { data: authData, isLoading: authLoading, error: authError } = useAdminAuth()
  const logoutMutation = useAdminLogout()

  useEffect(() => {
    // Without a token we know immediately the user is unauthenticated.
    // With a token we stay in "loading" until /auth confirms the account.
    if (!hasToken) {
      setIsAuthenticated(false)
      setUser(null)
    }
    setLoading(false)
  }, [hasToken])

  useEffect(() => {
    if (authData?.data) {
      // Only treat admins as authenticated for this panel; a valid but
      // non-admin token would otherwise get 403 on every admin request.
      if (authData.data.isAdmin === true) {
        setUser(authData.data)
        setIsAuthenticated(true)
      } else {
        setUser(null)
        setIsAuthenticated(false)
        localStorage.removeItem('token')
      }
    } else if (authError) {
      setUser(null)
      setIsAuthenticated(false)
      localStorage.removeItem('token')
    }
  }, [authData, authError])

  const logout = async () => {
    try {
      await logoutMutation.mutateAsync()
      setIsAuthenticated(false)
      setUser(null)
    } catch (error) {
      console.error('Logout error:', error)
    }
  }

  const value = {
    isAuthenticated,
    user,
    // Stay in "loading" until the /auth result has also been copied into
    // isAuthenticated (done in an effect). Without this there is one render where
    // the query has finished but isAuthenticated is still false, which makes the
    // router redirect a refreshed deep link (e.g. /admin/users) to /login and
    // then back to the dashboard.
    loading:
      loading ||
      (hasToken && authLoading) ||
      (hasToken && authData?.data?.isAdmin === true && !isAuthenticated),
    logout,
    refetchAuth: () => {
      // Trigger auth refetch if needed
    }
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
