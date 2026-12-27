import { useState } from 'react'
import toast from 'react-hot-toast'
import { API_URL } from '../api'
import { IconArrow, IconCheck } from '../components/icons'
import PageHero from '../components/PageHero'

const monthAccents = ['var(--anchor)', 'var(--ember)', 'var(--sage)']

const PERKS = [
  { t: 'A six-month plan', d: 'Month by month' },
  { t: 'Built around you', d: 'From your own resume' },
  { t: 'Clear milestones', d: 'Know what done looks like' },
]

// Shown only until a real roadmap is built (card is labelled "Example").
const EXAMPLE_STEPS = [
  { t: 'Now', d: 'Where you are today' },
  { t: 'Next', d: 'Grow the missing skills' },
  { t: 'Apply', d: 'Target your dream roles' },
  { t: 'Land', d: 'Your goal' },
]

// Drawn "Future you" scene: golden-hour skyline, lit windows, laptop on a desk.
function FutureScene() {
  const towers = [
    [6, 88, 28, 72], [38, 106, 20, 54], [62, 72, 30, 88],
    [96, 110, 18, 50], [118, 94, 28, 66], [150, 80, 22, 80], [176, 102, 24, 58],
  ]
  return (
    <svg viewBox="0 0 200 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="djSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f9cf8c" />
          <stop offset="0.45" stopColor="#e98a4b" />
          <stop offset="1" stopColor="#6b3a24" />
        </linearGradient>
        <radialGradient id="djSun">
          <stop offset="0" stopColor="#fff3d1" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff3d1" stopOpacity="0" />
        </radialGradient>
        <pattern id="djWin" width="8" height="10" patternUnits="userSpaceOnUse">
          <rect x="2" y="3" width="3" height="4" fill="#ffd58a" opacity="0.9" />
        </pattern>
      </defs>
      <rect width="200" height="180" fill="url(#djSky)" />
      <circle cx="140" cy="84" r="50" fill="url(#djSun)" />
      <circle cx="140" cy="84" r="12" fill="#fff0c9" />
      {/* hazy far skyline */}
      <g fill="#b8683f" opacity="0.5">
        <rect x="0" y="108" width="22" height="60" />
        <rect x="26" y="96" width="16" height="72" />
        <rect x="104" y="100" width="20" height="68" />
        <rect x="160" y="92" width="18" height="76" />
      </g>
      {/* near towers with lit windows */}
      {towers.map(([x, y, w, h]) => (
        <g key={x}>
          <rect x={x} y={y} width={w} height={h} fill="#2a1710" />
          <rect x={x} y={y} width={w} height={h} fill="url(#djWin)" />
        </g>
      ))}
      {/* desk + laptop */}
      <rect x="0" y="150" width="200" height="30" fill="#150e0a" />
      <polygon points="78,148 126,148 120,120 84,120" fill="#1d150f" />
      <polygon points="82,146 122,146 117,124 86,124" fill="#ffcf8a" opacity="0.3" />
      <rect x="66" y="148" width="72" height="5" rx="2" fill="#2d2118" />
      <rect x="150" y="140" width="12" height="10" rx="2" fill="#3a2a1f" />
      <ellipse cx="156" cy="140" rx="6" ry="2" fill="#6b4a33" />
    </svg>
  )
}

export default function DreamJob() {
  const [dreamJob, setDreamJob] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const resumeText = localStorage.getItem('resumeText') || ''

  const handleGenerate = async () => {
    if (!dreamJob.trim()) return setError('Describe your dream job first.')
    if (!resumeText) return setError('Upload your resume first, so the roadmap is built around you.')
    const loadingToast = toast.loading('Building your roadmap…')
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const res = await fetch(`${API_URL}/dream-job`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dream_job: dreamJob, resume_text: resumeText }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Request failed")
      setResult(data)
      toast.success('Roadmap ready', { id: loadingToast })
    } catch (err) {
      const message = err instanceof Error && err.message && err.message !== "Failed to fetch" ? err.message : 'Couldn’t reach the server. Make sure the backend is running, then try again.'
      setError(message)
      toast.error(message, { id: loadingToast })
    }

    setLoading(false)
  }

  const goForm = () => document.getElementById('roadmap')?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const months = result?.months || []
  const clip = (s, n) => (s && s.length > n ? `${s.slice(0, n).trim()}…` : s)

  // Timeline in the hero card: real months once a roadmap exists, example otherwise.
  const steps = months.length
    ? [
        ...months.slice(0, 3).map((m) => ({ t: m.period, d: clip(m.focus, 44) })),
        { t: 'Goal', d: clip(result.goal, 44) || 'Your target role' },
      ]
    : EXAMPLE_STEPS

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">

      <PageHero
        eyebrow="Dream job"
        title={<>Your dream job is <span className="hl">closer than you think.</span></>}
        sub="Name the job you actually want — even if you’re not qualified yet. Roleflow builds a six-month plan from where you are now to there."
        perks={PERKS}
        side="DREAM BIG · PLAN SMART · GET THERE"
        actions={
          <button onClick={goForm} className="btn btn-primary btn-cta">
            Build my roadmap
            <span className="btn-cta__arrow" aria-hidden="true"><IconArrow /><IconArrow /></span>
          </button>
        }
      >
        <div className="dj-visual">
          <div className="dj-card">
            <svg className="dj-path" viewBox="0 0 200 160" fill="none" aria-hidden="true">
              <path d="M10 150 C 70 140, 40 90, 100 84 S 150 40, 190 10" stroke="#ffb86b" strokeWidth="6" strokeLinecap="round" />
              <path d="M10 150 C 70 140, 40 90, 100 84 S 150 40, 190 10" stroke="#17120e" strokeWidth="1.5" strokeDasharray="4 7" strokeLinecap="round" />
            </svg>
            {!months.length && <span className="dj-ex">Example</span>}
            <h4>Your Dream Role</h4>
            <p className="dj-sub">{dreamJob.trim() ? clip(dreamJob.trim(), 56) : 'Where you want to be'}</p>
            <ol className="dj-steps">
              {steps.map((s, i) => (
                <li key={i} className={i === 0 || (months.length > 0 && i === steps.length - 1) ? 'on' : ''}>
                  <b>{s.t}</b>
                  {s.d && <small>{s.d}</small>}
                </li>
              ))}
            </ol>
          </div>

          <div className="dj-polaroid" aria-hidden="true">
            <div className="dj-photo"><FutureScene /></div>
            <span>Future you.</span>
          </div>
          <div className="glass rf-chip"><span className="rf-dot" /> {months.length ? 'Your six-month plan' : 'A six-month plan'}</div>
        </div>
      </PageHero>

      {/* ---------------- Roadmap builder ---------------- */}
      <div id="roadmap" className="max-w-4xl mx-auto" style={{ marginTop: 'clamp(2.5rem, 6vw, 4rem)', scrollMarginTop: '5rem' }}>

        <div className="glass" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', borderRadius: 18 }}>
          <label htmlFor="dj" className="t-mono dj-lbl">What is your dream job?</label>
          <textarea
            id="dj"
            className="field"
            style={{ minHeight: '7rem', resize: 'vertical' }}
            placeholder="e.g. Machine learning engineer at a product company, working on recommendations"
            value={dreamJob}
            onChange={(e) => setDreamJob(e.target.value)}
          />
          {!resumeText && (
            <p className="t-body" style={{ color: 'var(--ember-ink)', marginTop: '0.6rem', fontSize: '0.85rem' }}>
              No resume found yet — upload one first for a roadmap built around you.
            </p>
          )}
        </div>

        {error && <p className="t-body" role="alert" style={{ color: 'var(--clay)', marginTop: '1rem' }}>{error}</p>}

        <button onClick={handleGenerate} disabled={loading} className="btn btn-primary btn-cta w-full sm:w-auto" style={{ marginTop: '1.5rem' }}>
          {loading ? 'Building your roadmap…' : 'Build roadmap'}
          <span className="btn-cta__arrow" aria-hidden="true"><IconArrow /><IconArrow /></span>
        </button>

        {result && (
          <section className="rise" style={{ marginTop: 'clamp(2.5rem, 6vw, 3.5rem)' }} aria-live="polite">

            <div className="flex items-center gap-3 flex-wrap" style={{ marginBottom: '1.25rem' }}>
              <span className="tag tag--seen"><IconCheck /> Seen</span>
              <span className="t-body" style={{ color: 'var(--muted)' }}>Read where you are — here's the path.</span>
            </div>

            {(result.current_fit || result.goal) && (
              <div className="glass" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', borderRadius: 18 }}>
                {result.current_fit && (
                  <div>
                    <p className="t-mono" style={{ color: 'var(--anchor)' }}>Where you are now</p>
                    <p className="t-body" style={{ color: 'var(--ink)', marginTop: '0.25rem' }}>{result.current_fit}</p>
                  </div>
                )}
                {result.goal && (
                  <div style={{ marginTop: result.current_fit ? '1rem' : 0 }}>
                    <p className="t-mono" style={{ color: 'var(--sage)' }}>The goal</p>
                    <p className="t-body" style={{ color: 'var(--ink)', marginTop: '0.25rem' }}>{result.goal}</p>
                  </div>
                )}
              </div>
            )}

            {months.map((month, i) => (
              <div
                key={i}
                className="glass rise"
                style={{ '--accent-c': monthAccents[i % 3], padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1rem', borderRadius: 18, borderLeft: `4px solid ${monthAccents[i % 3]}`, animationDelay: `${i * 0.06}s` }}
              >
                <div className="flex items-center gap-3">
                  <span className="dj-num nums">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="t-h3">{month.period}</h3>
                </div>
                {month.focus && <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.5rem' }}>{month.focus}</p>}

                {month.actions && (
                  <div className="flex flex-col gap-1.5" style={{ marginTop: '0.85rem' }}>
                    {month.actions.map((action, j) => (
                      <div key={j} className="flex gap-2 items-start">
                        <span style={{ color: 'var(--sage)', marginTop: '0.2rem', flexShrink: 0 }}><IconCheck /></span>
                        <p className="t-body" style={{ color: 'var(--ink)', fontSize: '0.9rem' }}>{action}</p>
                      </div>
                    ))}
                  </div>
                )}

                {month.milestone && (
                  <div className="rounded-lg" style={{ marginTop: '0.85rem', padding: '0.5rem 0.75rem', background: 'color-mix(in srgb, var(--ember) 10%, transparent)', border: '1px solid var(--ember)' }}>
                    <p className="t-body" style={{ color: 'var(--ember-ink)', fontSize: '0.85rem' }}>
                      <span className="t-mono" style={{ marginRight: '0.5rem' }}>Milestone</span>{month.milestone}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  )
}