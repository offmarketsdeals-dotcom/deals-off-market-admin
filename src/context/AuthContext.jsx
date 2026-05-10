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

  const { data: authData, isLoading: authLoading, error: authError } = useAdminAuth()
  const logoutMutation = useAdminLogout()

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) {
      setIsAuthenticated(true)
    } else {
      setIsAuthenticated(false)
      setUser(null)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    if (authData?.data) {
      setUser(authData.data)
      setIsAuthenticated(true)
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
    loading: loading || authLoading,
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
