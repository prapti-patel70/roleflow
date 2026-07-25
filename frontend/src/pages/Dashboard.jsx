import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getUserId } from '../userId'

const Arrow = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

const statAccents = ['var(--anchor)', 'var(--ember)', 'var(--sage)', 'var(--muted)']

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [resumeText, setResumeText] = useState('')
  const [wordCount, setWordCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadResume = async () => {
      let text = localStorage.getItem('resumeText')

      if (!text) {
        try {
          const res = await fetch('http://127.0.0.1:8000/get-history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: getUserId() }),
          })
          const data = await res.json()
          if (data.resume_text) {
            text = data.resume_text
            localStorage.setItem('resumeText', text)
          }
        } catch (err) {
          console.error('Failed to load from Firebase', err)
        }
      }

      if (!text) {
        navigate('/upload')
      } else {
        setResumeText(text)
        setWordCount(text.split(' ').filter(w => w).length)
      }
      setLoading(false)
    }
    loadResume()
  }, [])

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const firstName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'there'

  const stats = [
    { label: 'Words in resume', value: wordCount },
    { label: 'Characters', value: resumeText.length.toLocaleString() },
    { label: 'AI features ready', value: '4' },
    { label: 'Status', value: 'Active' },
  ]

  const actionCards = [
    { title: 'Job matches', desc: 'Real openings scored against your resume', path: '/jobs' },
    { title: 'Interview practice', desc: 'Answer by voice, get feedback on what you said', path: '/interview' },
    { title: 'Rejection autopsy', desc: 'Understand why you were passed over, and how to fix it', path: '/rejection' },
    { title: 'Dream job roadmap', desc: 'A six-month plan to your target role', path: '/dreamjob' },
  ]

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-20">
        <p className="t-mono" style={{ color: 'var(--muted)' }}>Loading your dashboard…</p>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16">

      <header>
        <p className="t-mono" style={{ color: 'var(--muted)' }}>{getGreeting()}</p>
        <h1 className="t-hero" style={{ marginTop: '0.5rem', fontSize: 'clamp(2rem, 1.4rem + 3vw, 3.25rem)' }}>{firstName}</h1>
        <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.75rem' }}>Your resume is in. Here's what you can do with it.</p>
      </header>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4" style={{ marginTop: '2rem' }}>
        {stats.map((s, i) => (
          <div key={i} className="card" style={{ padding: '1.1rem', borderLeft: `3px solid ${statAccents[i % statAccents.length]}` }}>
            <div className="nums" style={{ color: 'var(--ink)', fontWeight: 700, fontSize: '1.5rem', lineHeight: 1 }}>{s.value}</div>
            <div className="t-mono" style={{ color: 'var(--muted)', marginTop: '0.4rem' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <h2 className="t-h2" style={{ marginTop: '2.5rem' }}>Quick actions</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4" style={{ marginTop: '1rem' }}>
        {actionCards.map((c, i) => (
          <Link key={i} to={c.path} className="card group flex items-center justify-between gap-3 transition-colors hover:[background:var(--surface-2)]" style={{ padding: 'clamp(1.1rem, 3vw, 1.4rem)' }}>
            <div className="min-w-0">
              <h3 className="t-h3">{c.title}</h3>
              <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.2rem', fontSize: '0.9rem' }}>{c.desc}</p>
            </div>
            <span className="shrink-0 transition-transform group-hover:translate-x-1" style={{ color: 'var(--muted)' }}><Arrow /></span>
          </Link>
        ))}
      </div>

      {/* Resume preview */}
      <div className="card" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '2.5rem' }}>
        <div className="flex items-center justify-between gap-3" style={{ marginBottom: '1rem' }}>
          <h2 className="t-h3">Your resume</h2>
          <button onClick={() => navigate('/upload')} className="btn btn-ghost">Upload new</button>
        </div>
        <div className="rounded-xl" style={{ background: 'var(--surface-2)', padding: '1rem', maxHeight: '12rem', overflowY: 'auto', whiteSpace: 'pre-wrap', color: 'var(--muted)', fontSize: '0.85rem', lineHeight: 1.6 }}>
          {resumeText.slice(0, 800)}
          {resumeText.length > 800 && '…'}
        </div>
      </div>

      {/* Tip */}
      <div className="card" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.5rem' }}>
        <p className="t-mono" style={{ color: 'var(--ember-ink)' }}>Tip</p>
        <p className="t-body" style={{ color: 'var(--ink)', marginTop: '0.5rem', maxWidth: '52ch' }}>
          Practice three interview questions a day. Small and steady moves the needle more than cramming the night before.
        </p>
      </div>

    </div>
  )
}
