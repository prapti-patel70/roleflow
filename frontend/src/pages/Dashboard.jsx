import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { API_URL } from '../api'
import { getUserId } from '../userId'
import { IconArrow } from '../components/icons'

const statAccents = ['var(--anchor)', 'var(--ember)', 'var(--sage)', 'var(--muted)']

// Numbers count up once; text values are shown as they are.
function CountUp({ value }) {
  const isNum = typeof value === 'number'
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [n, setN] = useState(0)

  useEffect(() => {
    if (!isNum || reduceMotion) return
    let raf
    let start
    const dur = 900
    const tick = (t) => {
      if (start === undefined) start = t
      const p = Math.min(1, (t - start) / dur)
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, isNum, reduceMotion])

  if (!isNum) return value
  return (reduceMotion ? value : n).toLocaleString()
}


const SKILL_WORDS = [
  'pcr', 'data analysis', 'python', 'excel', 'sql', 'statistics', 'microbiology',
  'cell culture', 'biotechnology', 'documentation', 'machine learning', 'java',
  'javascript', 'react', 'accounting', 'finance', 'marketing', 'sales', 'research',
]

function readResume(text) {
  const lower = (text || '').toLowerCase()
  let field = 'Not named'
  if (/biotech/.test(lower)) field = 'Biotechnology'
  else if (/biology/.test(lower)) field = 'Biology'
  else if (/computer|software|developer/.test(lower)) field = 'Software'
  else if (/commerce|accounting|finance/.test(lower)) field = 'Commerce'
  else if (/\bnurs(e|ing)\b|pharmac|patient care/.test(lower)) field = 'Healthcare'
  else if (/\bsales\b|marketing/.test(lower)) field = 'Sales and marketing'
  else if (/\bchef\b|kitchen|hospitality/.test(lower)) field = 'Hospitality'
  else if (/logistics|warehouse|supply chain/.test(lower)) field = 'Logistics'
  else if (/(mechanical|civil|electrical|chemical) engineer/.test(lower)) field = 'Engineering'
  else if (/\bteacher\b|classroom/.test(lower)) field = 'Teaching'
  else if (/human resources|administrative|receptionist/.test(lower)) field = 'Office and people'
  const skills = SKILL_WORDS.filter((skill) => lower.includes(skill) && skill !== 'biotechnology')
  const thin = []
  if (!/\d/.test(text || '')) thin.push('No results or numbers')
  if ((text || '').split(/\s+/).filter(Boolean).length < 40) thin.push('Very short')
  return {
    field,
    skills: skills.length ? skills.map((skill) => skill === 'pcr' ? 'PCR' : skill === 'python' ? 'Python' : skill).join(', ') : 'None named',
    thin: thin.length ? thin.join('. ') : 'Results are mentioned',
  }
}

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [resumeText, setResumeText] = useState('')
  const [resumeReading, setResumeReading] = useState({ field: '', skills: '', thin: '' })
  const [greeting, setGreeting] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadResume = async () => {
      let text = localStorage.getItem('resumeText')

      if (!text) {
        try {
          const res = await fetch(`${API_URL}/get-history`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: getUserId() }),
          })
          const data = await res.json()
          if (data.resume_text) {
            text = data.resume_text
            localStorage.setItem('resumeText', text)
          } else {
            // A resume uploaded before login is stored under the browser id.
            const browserId = localStorage.getItem('userId')
            const signedInId = localStorage.getItem('firebaseUid')
            if (browserId && signedInId && browserId !== signedInId) {
              const older = await fetch(`${API_URL}/get-history`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_id: browserId }),
              })
              const olderData = await older.json()
              if (olderData.resume_text) {
                text = olderData.resume_text
                localStorage.setItem('resumeText', text)
                await fetch(`${API_URL}/save-resume`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ user_id: signedInId, resume_text: text }),
                })
              }
            }
          }
        } catch (err) {
          console.error('Failed to load from Firebase', err)
        }
      }

      if (!text) {
        navigate('/upload')
      } else {
        setResumeText(text)
        setResumeReading(readResume(text))
      }
      setLoading(false)
    }
    loadResume()
  }, [navigate])

  useEffect(() => {
    const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    fetch(`${API_URL}/greeting?timezone=${encodeURIComponent(browserTimezone)}`)
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data?.greeting) setGreeting(data.greeting)
      })
      .catch(() => {})
  }, [])

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const savedName = (localStorage.getItem('roleflowName') || '').trim()
  const firstName = savedName.split(' ')[0] || user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Welcome'

  const stats = [
    { label: 'Field on the resume', value: resumeReading.field },
    { label: 'Skills named', value: resumeReading.skills },
    { label: 'What is thin', value: resumeReading.thin },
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

      <header className="dash-hero">
        <p className="t-mono rise" style={{ color: 'var(--ember-ink)' }}>{greeting || getGreeting()}</p>
        <h1 className="t-hero rise d1" style={{ marginTop: '0.5rem', fontSize: 'clamp(2rem, 1.4rem + 3vw, 3.25rem)' }}>{firstName}</h1>
        <p className="t-body rise d2" style={{ color: 'var(--muted)', marginTop: '0.75rem' }}>Your resume is in. Here's what you can do with it.</p>
      </header>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4" style={{ marginTop: '2rem' }}>
        {stats.map((s, i) => (
          <div
            key={i}
            className={`glass stat-tile rise d${i + 2}`}
            style={{ '--tile': statAccents[i % statAccents.length] }}
          >
            <div className="stat-num nums"><CountUp value={s.value} /></div>
            <div className="t-mono" style={{ color: 'var(--muted)', marginTop: '0.55rem' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <h2 className="t-h2" style={{ marginTop: '2.5rem' }}>Quick actions</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4" style={{ marginTop: '1rem' }}>
        {actionCards.map((c, i) => (
          <Link
            key={i}
            to={c.path}
            className={`glass action-card group flex items-center justify-between gap-3 rise d${i + 4}`}
            style={{ padding: 'clamp(1.1rem, 3vw, 1.4rem)' }}
          >
            <div className="min-w-0">
              <span className="action-num nums">0{i + 1}</span>
              <h3 className="t-h3" style={{ marginTop: '0.25rem' }}>{c.title}</h3>
              <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.2rem', fontSize: '0.9rem' }}>{c.desc}</p>
            </div>
            <span className="shrink-0 arrow-nudge" style={{ color: 'var(--ember-ink)' }}><IconArrow /></span>
          </Link>
        ))}
      </div>

      {/* Resume preview, on a sheet of paper */}
      <div className="glass" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '2.5rem', borderRadius: 20 }}>
        <div className="flex items-center justify-between gap-3" style={{ marginBottom: '1rem' }}>
          <h2 className="t-h3">Your resume</h2>
          <button onClick={() => navigate('/upload')} className="btn btn-ghost">Upload new</button>
        </div>
        <div className="resume-sheet">
          {resumeText.slice(0, 800)}
          {resumeText.length > 800 && '…'}
        </div>
      </div>

      {/* Tip */}
      <div className="glass flex items-start gap-3" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.5rem', borderRadius: 20 }}>
        <span className="tip-dot" style={{ marginTop: '0.45rem' }} />
        <div>
          <p className="t-mono" style={{ color: 'var(--ember-ink)' }}>Tip</p>
          <p className="t-body" style={{ color: 'var(--ink)', marginTop: '0.5rem', maxWidth: '52ch' }}>
            Practice three interview questions a day. Small and steady moves the needle more than cramming the night before.
          </p>
        </div>
      </div>

    </div>
  )
}