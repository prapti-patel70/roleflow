import { useState } from 'react'
import toast from 'react-hot-toast'
import { API_URL } from '../api'
import { IconArrow, IconCheck, IconMark } from '../components/icons'
import PageHero from '../components/PageHero'

const PERKS = [
  { t: 'The real reason', d: 'Not a generic list' },
  { t: 'Every issue found', d: 'Read against the job' },
  { t: 'A fix plan', d: 'Clear next steps' },
]

// Decorative example only, shown until you run a real autopsy.
const EXAMPLE_GAPS = [
  ['Missing skills', 72],
  ['Not enough impact', 54],
  ['Could be stronger', 36],
]

export default function RejectionAutopsy() {
  const [jobDesc, setJobDesc] = useState('')
  const [resumeText, setResumeText] = useState(() => localStorage.getItem('resumeText') || '')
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
      const res = await fetch(`${API_URL}/rejection-autopsy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_desc: jobDesc, resume_text: resumeText }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Request failed")
      setResult(data)
      toast.success('Rejection analyzed', { id: loadingToast })
    } catch (err) {
      const message = err instanceof Error && err.message && err.message !== "Failed to fetch" ? err.message : 'Couldn’t reach the server. Make sure the backend is running, then try again.'
      setError(message)
      toast.error(message, { id: loadingToast })
    }
    setLoading(false)
  }

  const goForm = () => document.getElementById('autopsy')?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const issues = result?.all_issues || []
  const gapCount = issues.length

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">

      <PageHero
        eyebrow="Rejection autopsy"
        title={<>Understand <span className="hl">why you didn’t</span> get the role.</>}
        sub="Paste the job and the resume you sent. Roleflow reads both the way a recruiter never did, and tells you the real reason you were passed over — and exactly how to fix it."
        perks={PERKS}
        side="LEARN FROM REJECTION · MOVE FORWARD STRONGER"
        actions={
          <button onClick={goForm} className="btn btn-primary btn-cta">
            Run an autopsy
            <span className="btn-cta__arrow" aria-hidden="true"><IconArrow /><IconArrow /></span>
          </button>
        }
      >
        <div className="ra-visual">
          <div className="ra-back" aria-hidden="true" />
          <div className="ra-sheet">
            <span className="ra-stamp">{result ? 'ANALYZED' : 'NOT SELECTED'}</span>
            {!result && <span className="jm-ex">Example</span>}
            <h4>Rejection Autopsy</h4>
            <p>{result ? 'Your result' : 'Software Engineer · Sample'}</p>

            {result && issues.length > 0
              ? issues.slice(0, 3).map((t, i) => <p key={i} className="ra-issue">{t}</p>)
              : EXAMPLE_GAPS.map(([name, v]) => (
                  <div key={name} className="ra-gap">
                    <span>{name}</span>
                    <div className="ra-track"><i style={{ width: `${v}%` }} /></div>
                  </div>
                ))}
          </div>
          <div className="glass rf-chip">
            <span className="rf-dot" />
            {result ? `Found ${gapCount} ${gapCount === 1 ? 'issue' : 'issues'}` : 'Found 3 key gaps (example)'}
          </div>
        </div>
      </PageHero>

      {/* ---------------- The autopsy form ---------------- */}
      <div id="autopsy" className="max-w-4xl mx-auto" style={{ marginTop: 'clamp(2.5rem, 6vw, 4rem)', scrollMarginTop: '5rem' }}>

        <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
          <div className="glass" style={{ padding: '1.1rem', borderRadius: 18 }}>
            <label htmlFor="jd" className="t-mono ra-lbl">The job description</label>
            <textarea
              id="jd"
              className="field"
              style={{ minHeight: '11rem', resize: 'vertical' }}
              placeholder="Paste the job description here"
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
            />
          </div>
          <div className="glass" style={{ padding: '1.1rem', borderRadius: 18 }}>
            <label htmlFor="cv" className="t-mono ra-lbl">The resume you sent</label>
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
          className="btn btn-primary btn-cta w-full sm:w-auto"
          style={{ marginTop: '1.5rem' }}
        >
          {loading ? 'Analyzing…' : 'Analyze rejection'}
          <span className="btn-cta__arrow" aria-hidden="true"><IconArrow /><IconArrow /></span>
        </button>

        {result && (
          <section className="rise" style={{ marginTop: 'clamp(2.5rem, 6vw, 3.5rem)' }} aria-live="polite">

            {/* The Seen moment */}
            <div className="flex items-center gap-3 flex-wrap" style={{ marginBottom: '1.25rem' }}>
              <span className="tag tag--seen"><IconCheck /> Seen</span>
              <span className="t-body" style={{ color: 'var(--muted)' }}>Read your resume and the job, in full.</span>
            </div>

            {/* Primary reason — the forensic centre */}
            <div
              className="glass"
              style={{ borderRadius: 18, borderColor: 'var(--clay)', boxShadow: '0 0 0 4px color-mix(in srgb, var(--clay) 18%, transparent)', padding: 'clamp(1.25rem, 4vw, 1.75rem)' }}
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
                    <li key={i} className="glass flex gap-3 p-3" style={{ borderRadius: 14 }}>
                      <span style={{ color: 'var(--clay)', marginTop: '0.15rem', flexShrink: 0 }}><IconMark /></span>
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
                    <li key={i} className="glass flex gap-3 p-3" style={{ borderRadius: 14 }}>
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
    </div>
  )
}
