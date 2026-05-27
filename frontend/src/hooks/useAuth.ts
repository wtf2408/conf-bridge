import { useState, useCallback } from 'react'
import api from '../services/api'

export interface User {
  id: string
  email: string
  name: string
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(() => {
    const s = localStorage.getItem('user')
    return s ? JSON.parse(s) : null
  })

  const token = localStorage.getItem('access_token')

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password })
    localStorage.setItem('access_token', res.data.access_token)
    localStorage.setItem('refresh_token', res.data.refresh_token)
    localStorage.setItem('user', JSON.stringify(res.data.user))
    setUser(res.data.user)
    return res.data.user as User
  }, [])

  const register = useCallback(async (email: string, password: string, name: string) => {
    const res = await api.post('/auth/register', { email, password, name })
    localStorage.setItem('access_token', res.data.access_token)
    localStorage.setItem('refresh_token', res.data.refresh_token)
    // Fetch user info
    const me = await api.get('/users/me')
    localStorage.setItem('user', JSON.stringify(me.data))
    setUser(me.data)
    return me.data as User
  }, [])

  const logout = useCallback(async () => {
    const refresh = localStorage.getItem('refresh_token')
    if (refresh) {
      try { await api.post('/auth/logout', { refresh_token: refresh }) } catch {}
    }
    localStorage.clear()
    setUser(null)
  }, [])

  return { user, token, login, register, logout, isAuthenticated: !!user && !!token }
}
