import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await register(email, password, name)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Ошибка регистрации')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card} className="card">
        <h1 style={styles.logo}>КонфБридж</h1>
        <p style={styles.sub}>Создать аккаунт</p>
        <form onSubmit={handleSubmit} style={styles.form}>
          <label style={styles.label}>Имя</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Иван Иванов" required />
          <label style={{ ...styles.label, marginTop: '0.75rem' }}>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.ru" required />
          <label style={{ ...styles.label, marginTop: '0.75rem' }}>Пароль</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" minLength={6} required />
          {error && <p className="error">{error}</p>}
          <button type="submit" className="btn-primary" style={styles.btn} disabled={loading}>
            {loading ? <span className="spinner" /> : 'Создать аккаунт'}
          </button>
        </form>
        <p style={styles.footer}>
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </p>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  card: { width: '100%', maxWidth: 400 },
  logo: { fontSize: '1.8rem', fontWeight: 700, color: '#4f6ef7', textAlign: 'center' },
  sub: { textAlign: 'center', color: 'var(--text-dim)', marginBottom: '2rem', marginTop: '0.3rem' },
  form: { display: 'flex', flexDirection: 'column', gap: '0.4rem' },
  label: { fontSize: '0.85rem', color: 'var(--text-dim)' },
  btn: { marginTop: '1.5rem', width: '100%', padding: '0.75rem' },
  footer: { textAlign: 'center', marginTop: '1.25rem', color: 'var(--text-dim)', fontSize: '0.9rem' },
}
