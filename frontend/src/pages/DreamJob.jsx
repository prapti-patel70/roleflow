import { useState } from 'react'
import toast from 'react-hot-toast'

const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" />
  </svg>
)

const monthAccents = ['var(--anchor)', 'var(--ember)', 'var(--sage)']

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
      const res = await fetch('http://127.0.0.1:8000/dream-job', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dream_job: dreamJob, resume_text: resumeText }),
      })
      const data = await res.json()
      setResult(data)
      toast.success('Roadmap ready', { id: loadingToast })
    } catch {
      setError('Couldn’t reach the server. Make sure the backend is running, then try again.')
      toast.error('Couldn’t reach the server — is the backend running?', { id: loadingToast })
    }

    setLoading(false)
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16">

      <header>
        <p className="t-mono" style={{ color: 'var(--muted)' }}>Where you are, to there</p>
        <h1 className="t-hero" style={{ marginTop: '0.5rem', fontSize: 'clamp(2rem, 1.4rem + 3vw, 3.25rem)' }}>Dream job roadmap</h1>
        <p className="t-body" style={{ color: 'var(--muted)', marginTop: '1rem', maxWidth: '54ch' }}>
          Name the job you actually want — even if you're not qualified yet. Roleflow builds a six-month
          plan from where you are now to there.
        </p>
      </header>

      <div className="card" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '2rem' }}>
        <label htmlFor="dj" className="t-mono" style={{ color: 'var(--muted)', display: 'block', marginBottom: '0.5rem' }}>What is your dream job?</label>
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

      <button onClick={handleGenerate} disabled={loading} className="btn btn-primary w-full sm:w-auto" style={{ marginTop: '1.5rem' }}>
        {loading ? 'Building your roadmap…' : 'Build roadmap'}
      </button>

      {result && (
        <section className="rise" style={{ marginTop: 'clamp(2.5rem, 6vw, 3.5rem)' }} aria-live="polite">

          <div className="flex items-center gap-3 flex-wrap" style={{ marginBottom: '1.25rem' }}>
            <span className="tag tag--seen"><Check /> Seen</span>
            <span className="t-body" style={{ color: 'var(--muted)' }}>Read where you are — here's the path.</span>
          </div>

          {(result.current_fit || result.goal) && (
            <div className="card" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)' }}>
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

          {result.months && result.months.map((month, i) => (
            <div
              key={i}
              className="card rise"
              style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1rem', borderLeft: `4px solid ${monthAccents[i % 3]}`, animationDelay: `${i * 0.06}s` }}
            >
              <div className="flex items-center gap-3">
                <span className="t-mono nums" style={{ color: 'var(--muted)' }}>{String(i + 1).padStart(2, '0')}</span>
                <h3 className="t-h3">{month.period}</h3>
              </div>
              {month.focus && <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.5rem' }}>{month.focus}</p>}

              {month.actions && (
                <div className="flex flex-col gap-1.5" style={{ marginTop: '0.85rem' }}>
                  {month.actions.map((action, j) => (
                    <div key={j} className="flex gap-2 items-start">
                      <span style={{ color: 'var(--sage)', marginTop: '0.2rem', flexShrink: 0 }}><Check /></span>
                      <p className="t-body" style={{ color: 'var(--ink)', fontSize: '0.9rem' }}>{action}</p>
                    </div>
                  ))}
                </div>
              )}

              {month.milestone && (
                <div className="rounded-lg" style={{ marginTop: '0.85rem', padding: '0.5rem 0.75rem', background: 'color-mix(in srgb, var(--ember) 8%, var(--surface))', border: '1px solid var(--ember)' }}>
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
  )
}
