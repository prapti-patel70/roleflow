import { useState } from 'react'
import toast from 'react-hot-toast'

const svg = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' }
const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" {...svg} strokeWidth={2.6}>
    <path d="M20 6L9 17l-5-5" />
  </svg>
)
const XMark = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" {...svg} strokeWidth={2.2}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

export default function RejectionAutopsy() {
  const [jobDesc, setJobDesc] = useState('')
  const [resumeText, setResumeText] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleAnalyze = async () => {
    if (!jobDesc.trim() || !resumeText.trim()) {
      setError('Add both the job description and your resume to run the autopsy.')
      return
    }
    const loadingToast = toast.loading('Analyzing the rejection…')
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const res = await fetch('http://127.0.0.1:8000/rejection-autopsy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_desc: jobDesc, resume_text: resumeText }),
      })
      const data = await res.json()
      setResult(data)
      toast.success('Rejection analyzed', { id: loadingToast })
    } catch {
      setError('Couldn’t reach the server. Make sure the backend is running, then try again.')
      toast.error('Couldn’t reach the server — is the backend running?', { id: loadingToast })
    }
    setLoading(false)
  }

  const labelStyle = { color: 'var(--muted)', display: 'block', marginBottom: '0.5rem' }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16">

      <header>
        <p className="t-mono" style={{ color: 'var(--muted)' }}>The silence, explained</p>
        <h1 className="t-hero" style={{ marginTop: '0.5rem', fontSize: 'clamp(2rem, 1.4rem + 3vw, 3.25rem)' }}>Rejection autopsy</h1>
        <p className="t-body" style={{ color: 'var(--muted)', marginTop: '1rem', maxWidth: '58ch' }}>
          Paste the job and the resume you sent. Roleflow reads both the way a recruiter never did,
          and tells you the real reason you were passed over — and exactly how to fix it.
        </p>
      </header>

      <div className="grid gap-4 sm:gap-6 md:grid-cols-2" style={{ marginTop: '2rem' }}>
        <div>
          <label htmlFor="jd" className="t-mono" style={labelStyle}>The job description</label>
          <textarea
            id="jd"
            className="field"
            style={{ minHeight: '11rem', resize: 'vertical' }}
            placeholder="Paste the job description here"
            value={jobDesc}
            onChange={(e) => setJobDesc(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="cv" className="t-mono" style={labelStyle}>The resume you sent</label>
          <textarea
            id="cv"
            className="field"
            style={{ minHeight: '11rem', resize: 'vertical' }}
            placeholder="Paste your resume text here"
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <p className="t-body" role="alert" style={{ color: 'var(--clay)', marginTop: '1rem' }}>{error}</p>
      )}

      <button
        onClick={handleAnalyze}
        disabled={loading}
        className="btn btn-primary w-full sm:w-auto"
        style={{ marginTop: '1.5rem' }}
      >
        {loading ? 'Analyzing…' : 'Analyze rejection'}
      </button>

      {result && (
        <section className="rise" style={{ marginTop: 'clamp(2.5rem, 6vw, 3.5rem)' }} aria-live="polite">

          {/* The Seen moment */}
          <div className="flex items-center gap-3 flex-wrap" style={{ marginBottom: '1.25rem' }}>
            <span className="tag tag--seen"><Check /> Seen</span>
            <span className="t-body" style={{ color: 'var(--muted)' }}>Read your resume and the job, in full.</span>
          </div>

          {/* Primary reason — the forensic centre */}
          <div
            className="rounded-2xl"
            style={{ border: '1px solid var(--clay)', background: 'color-mix(in srgb, var(--clay) 8%, var(--surface))', padding: 'clamp(1.25rem, 4vw, 1.75rem)' }}
          >
            <p className="t-mono" style={{ color: 'var(--clay)' }}>Primary reason</p>
            <p className="t-body" style={{ color: 'var(--ink)', marginTop: '0.5rem', fontSize: '1.1rem' }}>{result.primary_reason}</p>
          </div>

          {/* Everything that worked against you */}
          {result.all_issues && result.all_issues.length > 0 && (
            <div style={{ marginTop: '1.75rem' }}>
              <h2 className="t-h3">Everything that worked against you</h2>
              <ul className="flex flex-col gap-2" style={{ marginTop: '0.75rem' }}>
                {result.all_issues.map((issue, i) => (
                  <li key={i} className="flex gap-3 rounded-xl p-3" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
                    <span style={{ color: 'var(--clay)', marginTop: '0.15rem', flexShrink: 0 }}><XMark /></span>
                    <p className="t-body" style={{ color: 'var(--muted)' }}>{issue}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* The fix plan */}
          {result.fix_plan_steps && result.fix_plan_steps.length > 0 && (
            <div style={{ marginTop: '1.75rem' }}>
              <h2 className="t-h3">Your fix plan</h2>
              <ol className="flex flex-col gap-2" style={{ marginTop: '0.75rem' }}>
                {result.fix_plan_steps.map((step, i) => (
                  <li key={i} className="flex gap-3 rounded-xl p-3" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
                    <span className="t-mono nums" style={{ color: 'var(--sage)', marginTop: '0.15rem', flexShrink: 0 }}>{String(i + 1).padStart(2, '0')}</span>
                    <p className="t-body" style={{ color: 'var(--ink)' }}>{step}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
