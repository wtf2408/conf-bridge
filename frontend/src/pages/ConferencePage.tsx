import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useConference } from '../hooks/useConference'
import { useChat } from '../hooks/useChat'
import { useMediaRoom } from '../hooks/useMediaRoom'
import VideoGrid from '../components/VideoGrid'
import ChatPanel from '../components/ChatPanel'
import Controls from '../components/Controls'

export default function ConferencePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { conference, chatHistory, loading, error, join, endConference } = useConference(id)
  const [joined, setJoined] = useState(false)

  useEffect(() => {
    if (!id) return
    join(id)
      .then(() => setJoined(true))
      .catch(() => navigate('/dashboard'))
  }, [id])

  const { messages, sendMessage } = useChat(id!, chatHistory)
  const { localStream, remoteStreams, audioMuted, videoOff, connected, toggleAudio, toggleVideo, stopRecording } = useMediaRoom(id!)

  async function handleEnd() {
    if (!id) return
    try {
      const blob = await stopRecording()
      if (blob.size > 0) {
        await api.post(`/ai/recording/${id}`, blob, {
          headers: { 'Content-Type': 'audio/webm' },
        })
      }
    } catch (e) {
      console.warn('Recording upload failed:', e)
    }
    await endConference(id)
    navigate(`/conferences/${id}/summary`)
  }

  if (loading && !joined) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <span className="spinner" />
      </div>
    )
  }

  if (error) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: '1rem' }}>
        <p className="error">{error}</p>
        <button className="btn-primary" onClick={() => navigate('/dashboard')}>На главную</button>
      </div>
    )
  }

  const isHost = conference?.host_id === user?.id

  return (
    <div style={styles.page}>
      <div style={styles.topBar}>
        <span style={styles.brand}>КонфБридж</span>
        <span style={styles.title}>{conference?.title || 'Конференция'}</span>
        <span style={{ color: connected ? 'var(--success)' : 'var(--text-dim)', fontSize: '0.8rem' }}>
          {connected ? '● Подключено' : '○ Подключение...'}
        </span>
      </div>

      <div style={styles.body}>
        <div style={styles.videoArea}>
          <VideoGrid
            localStream={localStream}
            localLabel={user?.name || 'Вы'}
            remoteStreams={remoteStreams}
          />
        </div>
        <div style={styles.chatArea}>
          <ChatPanel
            messages={messages}
            onSend={sendMessage}
            currentUserId={user?.id || ''}
          />
        </div>
      </div>

      <Controls
        audioMuted={audioMuted}
        videoOff={videoOff}
        isHost={isHost}
        onToggleAudio={toggleAudio}
        onToggleVideo={toggleVideo}
        onEnd={handleEnd}
        onLeave={() => navigate('/dashboard')}
      />
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' },
  topBar: {
    display: 'flex', alignItems: 'center', gap: '1rem',
    padding: '0.6rem 1.5rem',
    background: 'var(--bg2)', borderBottom: '1px solid var(--border)',
    flexShrink: 0,
  },
  brand: { fontWeight: 700, color: 'var(--accent)', fontSize: '1rem' },
  title: { fontWeight: 600, flex: 1 },
  body: { flex: 1, display: 'flex', overflow: 'hidden' },
  videoArea: { flex: 1, padding: 12, overflow: 'hidden' },
  chatArea: { width: 320, flexShrink: 0 },
}
