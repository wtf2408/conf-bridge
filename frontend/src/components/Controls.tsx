import React from 'react'

interface Props {
  audioMuted: boolean
  videoOff: boolean
  isHost: boolean
  onToggleAudio: () => void
  onToggleVideo: () => void
  onEnd: () => void
  onLeave: () => void
}

export default function Controls({
  audioMuted, videoOff, isHost,
  onToggleAudio, onToggleVideo, onEnd, onLeave,
}: Props) {
  return (
    <div style={styles.bar}>
      <button
        className={`btn-icon ${audioMuted ? 'active' : ''}`}
        onClick={onToggleAudio}
        title={audioMuted ? 'Включить микрофон' : 'Выключить микрофон'}
      >
        {audioMuted ? '🔇' : '🎙️'}
      </button>

      <button
        className={`btn-icon ${videoOff ? 'active' : ''}`}
        onClick={onToggleVideo}
        title={videoOff ? 'Включить камеру' : 'Выключить камеру'}
      >
        {videoOff ? '🚫' : '📷'}
      </button>

      {isHost ? (
        <button className="btn-danger" style={styles.endBtn} onClick={onEnd}>
          Завершить конференцию
        </button>
      ) : (
        <button className="btn-ghost" style={styles.endBtn} onClick={onLeave}>
          Покинуть
        </button>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  bar: {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    gap: '1rem', padding: '0.75rem 1rem',
    background: 'var(--bg2)', borderTop: '1px solid var(--border)',
  },
  endBtn: { marginLeft: '1rem' },
}
