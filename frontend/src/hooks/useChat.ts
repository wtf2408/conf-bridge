import { useState, useEffect, useRef, useCallback } from 'react'

export interface ChatMessage {
  id: string
  user_id: string
  name: string
  text: string
  timestamp: string
}

export function useChat(conferenceId: string, initialHistory: ChatMessage[] = []) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialHistory)
  const [connected, setConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    const token = localStorage.getItem('access_token')
    if (!token || !conferenceId) return

    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const ws = new WebSocket(`${proto}://${window.location.host}/api/conferences/${conferenceId}/chat?token=${token}`)
    wsRef.current = ws

    ws.onopen = () => setConnected(true)
    ws.onclose = () => setConnected(false)

    ws.onmessage = (e) => {
      const data = JSON.parse(e.data)
      if (data.type === 'history') {
        setMessages(data.messages)
      } else if (data.type === 'message') {
        const { type: _t, ...msg } = data
        setMessages((prev) => [...prev, msg as ChatMessage])
      }
    }

    return () => ws.close()
  }, [conferenceId])

  const sendMessage = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'message', text }))
    }
  }, [])

  return { messages, connected, sendMessage }
}
