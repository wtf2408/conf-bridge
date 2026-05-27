import React, { useState, useRef, useEffect } from 'react'
import type { ChatMessage } from '../hooks/useChat'

interface Props {
  messages: ChatMessage[]
  onSend: (text: string) => void
  currentUserId: string
}

export default function ChatPanel({ messages, onSend, currentUserId }: Props) {
  const [text, setText] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  function handleSend(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    onSend(text.trim())
    setText('')
  }

  return (
    <div style={styles.panel}>
      <div style={styles.header}>Чат</div>
      <div style={styles.messages}>
        {messages.map((m) => {
          const isMe = m.user_id === currentUserId
          return (
            <div key={m.id} style={{ ...styles.msg, alignSelf: isMe ? 'flex-end' : 'flex-start' }}>
              {!isMe && <span style={styles.msgName}>{m.name}</span>}
              <div style={{ ...styles.bubble, background: isMe ? 'var(--accent)' : 'var(--bg3)' }}>
                {m.text}
              </div>
              <span style={styles.msgTime}>
                {new Date(m.timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={handleSend} style={styles.form}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Напишите сообщение..."
          style={{ flex: 1, borderRadius: '8px 0 0 8px' }}
        />
        <button type="submit" className="btn-primary" style={styles.sendBtn}>
          ➤
        </button>
      </form>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    display: 'flex', flexDirection: 'column',
    height: '100%', background: 'var(--bg2)',
    borderLeft: '1px solid var(--border)',
  },
  header: {
    padding: '0.75rem 1rem',
    borderBottom: '1px solid var(--border)',
    fontWeight: 600,
  },
  messages: {
    flex: 1, overflowY: 'auto', padding: '1rem',
    display: 'flex', flexDirection: 'column', gap: '0.5rem',
  },
  msg: { display: 'flex', flexDirection: 'column', maxWidth: '80%' },
  msgName: { fontSize: '0.75rem', color: 'var(--text-dim)', marginBottom: '2px' },
  bubble: { borderRadius: 10, padding: '0.5rem 0.8rem', fontSize: '0.9rem', wordBreak: 'break-word' },
  msgTime: { fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: '2px', alignSelf: 'flex-end' },
  form: { display: 'flex', padding: '0.75rem', borderTop: '1px solid var(--border)', gap: 0 },
  sendBtn: { borderRadius: '0 8px 8px 0', padding: '0 1rem' },
}
