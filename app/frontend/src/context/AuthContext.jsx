import { createContext, useContext, useEffect, useState } from 'react'
import apiClient from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchMe = async () => {
    const token = sessionStorage.getItem('access_token')
    if (!token) {
      setLoading(false)
      return
    }
    try {
      const res = await apiClient.get('/users/me')
      setUser(res.data.data)
    } catch {
      sessionStorage.removeItem('access_token')
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMe()
  }, [])

  const login = async (email, password) => {
    const res = await apiClient.post('/auth/login', { email, password })
    const { access_token, user: loggedInUser } = res.data.data
    sessionStorage.setItem('access_token', access_token)
    if (loggedInUser) {
      setUser(loggedInUser)
    } else {
      await fetchMe()
    }
  }

  const register = async (email, password) => {
    const res = await apiClient.post('/auth/register', { email, password })
    const { access_token, user: registeredUser } = res.data.data || {}
    if (access_token) {
      sessionStorage.setItem('access_token', access_token)
      if (registeredUser) {
        setUser(registeredUser)
      } else {
        await fetchMe()
      }
    }
  }

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout')
    } finally {
      sessionStorage.removeItem('access_token')
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
