import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../services/api'

interface ActionItem {
  task: string
  assignee: string
  deadline: string
}

interface Summary {
  id: string
  conference_id: string
  transcript: string
  summary: string
  decisions: string[]
  action_items: ActionItem[]
  key_numbers: string[]
  created_at: string
}

export default function SummaryPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    const poll = async () => {
      try {
        const res = await api.get(`/api/conferences/${id}/summary`)
        setSummary(res.data)
        setLoading(false)
      } catch (e: any) {
        if (e.response?.status === 404) {
          setTimeout(poll, 5000)
        } else {
          setError('Не удалось загрузить протокол')
          setLoading(false)
        }
      }
    }
    poll()
  }, [id])

  if (loading) {
    return (
      <div style={styles.center}>
        <span className="spinner" style={{ width: 36, height: 36, borderWidth: 3 }} />
        <p style={{ marginTop: '1rem', color: 'var(--text-dim)' }}>
          AI обрабатывает запись... Это может занять несколько минут
        </p>
      </div>
    )
  }

  if (error) {
    return (
      <div style={styles.center}>
        <p className="error">{error}</p>
        <button className="btn-primary" style={{ marginTop: '1rem' }} onClick={() => navigate('/dashboard')}>
          На главную
        </button>
      </div>
    )
  }

  if (!summary) return null

  const decisions = Array.isArray(summary.decisions) ? summary.decisions : JSON.parse(summary.decisions as any || '[]')
  const actionItems = Array.isArray(summary.action_items) ? summary.action_items : JSON.parse(summary.action_items as any || '[]')
  const keyNumbers = Array.isArray(summary.key_numbers) ? summary.key_numbers : JSON.parse(summary.key_numbers as any || '[]')

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <button className="btn-ghost" onClick={() => navigate('/dashboard')}>← Назад</button>
        <h1 style={styles.title}>Протокол встречи</h1>
        <span style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>
          {new Date(summary.created_at).toLocaleString('ru-RU')}
        </span>
      </header>

      <main style={styles.main}>
        <Section title="Краткое резюме">
          <p>{summary.summary}</p>
        </Section>

        {decisions.length > 0 && (
          <Section title="Принятые решения">
            <ul style={styles.list}>
              {decisions.map((d: string, i: number) => (
                <li key={i} style={styles.listItem}>✓ {d}</li>
              ))}
            </ul>
          </Section>
        )}

        {actionItems.length > 0 && (
          <Section title="Задачи и поручения">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {actionItems.map((a: ActionItem, i: number) => (
                <div key={i} className="card" style={styles.actionCard}>
                  <p style={{ fontWeight: 600 }}>{a.task}</p>
                  {a.assignee && (
                    <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                      Ответственный: {a.assignee}
                    </p>
                  )}
                  {a.deadline && (
                    <p style={{ color: 'var(--accent)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                      Срок: {a.deadline}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}

        {keyNumbers.length > 0 && (
          <Section title="Ключевые цифры и даты">
            <ul style={styles.list}>
              {keyNumbers.map((n: string, i: number) => (
                <li key={i} style={styles.listItem}>📊 {n}</li>
              ))}
            </ul>
          </Section>
        )}

        {summary.transcript && (
          <Section title="Транскрипт">
            <div style={styles.transcript}>{summary.transcript}</div>
          </Section>
        )}
      </main>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card" style={{ marginBottom: '1.25rem' }}>
      <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.9rem', color: 'var(--accent)' }}>
        {title}
      </h2>
      {children}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  center: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh' },
  page: { minHeight: '100vh' },
  header: {
    display: 'flex', alignItems: 'center', gap: '1rem',
    padding: '1rem 2rem', background: 'var(--bg2)', borderBottom: '1px solid var(--border)',
  },
  title: { flex: 1, fontSize: '1.1rem', fontWeight: 700 },
  main: { maxWidth: 800, margin: '2rem auto', padding: '0 1.5rem' },
  list: { listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.4rem' },
  listItem: { padding: '0.3rem 0', color: 'var(--text)' },
  actionCard: { padding: '0.85rem 1rem' },
  transcript: {
    fontSize: '0.88rem', color: 'var(--text-dim)', lineHeight: 1.7,
    maxHeight: 300, overflowY: 'auto',
    background: 'var(--bg3)', borderRadius: 8, padding: '1rem',
    whiteSpace: 'pre-wrap',
  },
}
