import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authAPI } from '../api/services'
import { connectSocket, disconnectSocket, joinRoom } from '../api/socket'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(() => { try { return JSON.parse(localStorage.getItem('smartbin_user')) } catch { return null } })
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  useEffect(() => {
    const token = localStorage.getItem('smartbin_token')
    if (!token) { setLoading(false); return }
    authAPI.getMe()
      .then(res => { setUser(res.data.data); setupSocket(res.data.data) })
      .catch(() => { localStorage.removeItem('smartbin_token'); localStorage.removeItem('smartbin_user'); setUser(null) })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const handler = () => logout()
    window.addEventListener('auth:logout', handler)
    return () => window.removeEventListener('auth:logout', handler)
  }, [])

  const setupSocket = (u) => {
    const socket = connectSocket()
    joinRoom('admin_dashboard')
    if (u?._id) joinRoom(`user_${u._id}`)
  }

  // Login accepts username OR email
  const login = useCallback(async (username, password) => {
    setError(null)
    const res = await authAPI.login({ username, password })
    const { token, user: u } = res.data
    localStorage.setItem('smartbin_token', token)
    localStorage.setItem('smartbin_user', JSON.stringify(u))
    setUser(u)
    setupSocket(u)
    return u
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('smartbin_token')
    localStorage.removeItem('smartbin_user')
    disconnectSocket()
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, error, setError, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be inside AuthProvider')
  return ctx
}
