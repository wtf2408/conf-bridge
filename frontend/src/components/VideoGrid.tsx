import React, { useEffect, useRef } from 'react'

interface VideoTileProps {
  stream: MediaStream | null
  label: string
  muted?: boolean
}

function VideoTile({ stream, label, muted = false }: VideoTileProps) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (ref.current && stream) {
      ref.current.srcObject = stream
    }
  }, [stream])

  return (
    <div style={styles.tile}>
      {stream ? (
        <video ref={ref} autoPlay playsInline muted={muted} style={styles.video} />
      ) : (
        <div style={styles.noVideo}>
          <span style={styles.avatar}>{label[0]?.toUpperCase()}</span>
        </div>
      )}
      <span style={styles.label}>{label}</span>
    </div>
  )
}

interface VideoGridProps {
  localStream: MediaStream | null
  localLabel: string
  remoteStreams: Map<string, MediaStream>
  remoteLabels?: Map<string, string>
}

export default function VideoGrid({ localStream, localLabel, remoteStreams, remoteLabels }: VideoGridProps) {
  const total = 1 + remoteStreams.size
  const cols = total <= 1 ? 1 : total <= 4 ? 2 : 3

  return (
    <div style={{ ...styles.grid, gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      <VideoTile stream={localStream} label={`${localLabel} (вы)`} muted />
      {Array.from(remoteStreams.entries()).map(([userId, stream]) => (
        <VideoTile
          key={userId}
          stream={stream}
          label={remoteLabels?.get(userId) || userId.slice(0, 8)}
        />
      ))}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  grid: {
    display: 'grid',
    gap: 8,
    width: '100%',
    height: '100%',
  },
  tile: {
    position: 'relative',
    background: 'var(--bg3)',
    borderRadius: 10,
    overflow: 'hidden',
    aspectRatio: '16/9',
  },
  video: { width: '100%', height: '100%', objectFit: 'cover' },
  noVideo: {
    width: '100%', height: '100%',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  avatar: {
    width: 64, height: 64,
    borderRadius: '50%',
    background: 'var(--accent)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '1.8rem', fontWeight: 700, color: '#fff',
    lineHeight: '64px', textAlign: 'center',
  },
  label: {
    position: 'absolute', bottom: 8, left: 10,
    background: 'rgba(0,0,0,0.55)',
    color: '#fff', fontSize: '0.8rem',
    borderRadius: 6, padding: '2px 8px',
  },
}
