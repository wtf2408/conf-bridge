import React, { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import api from '../services/api'
import type { Conference } from '../hooks/useConference'

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [conferences, setConferences] = useState<Conference[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    api.get('/api/conferences/my')
      .then((r) => setConferences(r.data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  async function createConference() {
    if (!newTitle.trim()) return
    setCreating(true)
    try {
      const res = await api.post('/api/conferences', { title: newTitle })
      navigate(`/conferences/${res.data.id}`)
    } catch (e) {
      console.error(e)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <span style={styles.brand}>КонфБридж</span>
        <div style={styles.headerRight}>
          <span style={styles.userName}>{user?.name}</span>
          <button className="btn-ghost" onClick={handleLogout}>Выйти</button>
        </div>
      </header>

      <main style={styles.main}>
        <div style={styles.top}>
          <h2>Мои конференции</h2>
          <button className="btn-primary" onClick={() => setShowCreate(true)}>+ Новая конференция</button>
        </div>

        {showCreate && (
          <div className="card" style={styles.createCard}>
            <h3 style={{ marginBottom: '0.75rem' }}>Создать конференцию</h3>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Название встречи"
              onKeyDown={(e) => e.key === 'Enter' && createConference()}
            />
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.75rem' }}>
              <button className="btn-primary" onClick={createConference} disabled={creating}>
                {creating ? <span className="spinner" /> : 'Создать и войти'}
              </button>
              <button className="btn-ghost" onClick={() => setShowCreate(false)}>Отмена</button>
            </div>
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: 'center', marginTop: '3rem' }}><span className="spinner" /></div>
        ) : conferences.length === 0 ? (
          <div style={styles.empty}>
            <p>У вас пока нет конференций</p>
            <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem', marginTop: '0.5rem' }}>
              Создайте новую или дождитесь приглашения
            </p>
          </div>
        ) : (
          <div style={styles.grid}>
            {conferences.map((c) => (
              <ConferenceCard key={c.id} conference={c} />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

function ConferenceCard({ conference: c }: { conference: Conference }) {
  const navigate = useNavigate()
  const isEnded = !!c.ended_at
  const statusColor = isEnded ? 'var(--text-dim)' : 'var(--success)'
  const statusLabel = isEnded ? 'Завершена' : 'Активна'

  return (
    <div className="card" style={styles.confCard}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <h3 style={{ fontSize: '1rem', marginBottom: '0.4rem' }}>{c.title}</h3>
        <span style={{ color: statusColor, fontSize: '0.8rem', fontWeight: 600 }}>{statusLabel}</span>
      </div>
      <p style={{ color: 'var(--text-dim)', fontSize: '0.82rem', marginBottom: '1rem' }}>
        {new Date(c.created_at).toLocaleString('ru-RU')}
      </p>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {!isEnded && (
          <button className="btn-primary" style={{ fontSize: '0.85rem', padding: '0.4rem 1rem' }}
            onClick={() => navigate(`/conferences/${c.id}`)}>
            Войти
          </button>
        )}
        {isEnded && (
          <Link to={`/conferences/${c.id}/summary`}>
            <button className="btn-ghost" style={{ fontSize: '0.85rem', padding: '0.4rem 1rem' }}>
              Протокол
            </button>
          </Link>
        )}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', display: 'flex', flexDirection: 'column' },
  header: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '1rem 2rem', borderBottom: '1px solid var(--border)', background: 'var(--bg2)',
  },
  brand: { fontSize: '1.2rem', fontWeight: 700, color: 'var(--accent)' },
  headerRight: { display: 'flex', alignItems: 'center', gap: '1rem' },
  userName: { color: 'var(--text-dim)', fontSize: '0.9rem' },
  main: { padding: '2rem', maxWidth: 960, margin: '0 auto', width: '100%' },
  top: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' },
  createCard: { marginBottom: '1.5rem' },
  empty: { textAlign: 'center', marginTop: '4rem', color: 'var(--text)' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' },
  confCard: { display: 'flex', flexDirection: 'column' },
}
