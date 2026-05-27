import { useState, useCallback } from 'react'
import api from '../services/api'

export interface Conference {
  id: string
  title: string
  host_id: string
  scheduled_at: string | null
  started_at: string | null
  ended_at: string | null
  created_at: string
}

export function useConference(id?: string) {
  const [conference, setConference] = useState<Conference | null>(null)
  const [chatHistory, setChatHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const fetch = useCallback(async (confId: string) => {
    setLoading(true)
    try {
      const res = await api.get(`/api/conferences/${confId}`)
      setConference(res.data)
    } catch (e: any) {
      setError(e.response?.data?.error || 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  const join = useCallback(async (confId: string) => {
    setLoading(true)
    try {
      const res = await api.post(`/api/conferences/${confId}/join`)
      setConference(res.data.conference)
      setChatHistory(res.data.chat_history || [])
      return res.data
    } catch (e: any) {
      setError(e.response?.data?.error || 'Failed to join')
      throw e
    } finally {
      setLoading(false)
    }
  }, [])

  const endConference = useCallback(async (confId: string) => {
    await api.post(`/api/conferences/${confId}/end`)
  }, [])

  return { conference, chatHistory, loading, error, fetch, join, endConference }
}
