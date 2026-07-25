import { useState, useMemo } from 'react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'

const svg = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }
const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" {...svg} strokeWidth={2.6}>
    <path d="M20 6L9 17l-5-5" />
  </svg>
)
const Arrow = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" {...svg}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)
const Heart = ({ filled }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.8 6.6a5 5 0 0 0-7.1 0L12 8.3l-1.7-1.7a5 5 0 1 0-7.1 7.1L12 21.5l8.8-8.8a5 5 0 0 0 0-7.1z" />
  </svg>
)

export default function JobMatches() {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const [savedJobs, setSavedJobs] = useState(() => {
    return JSON.parse(localStorage.getItem('savedJobs') || '[]')
  })

  // Filter states
  const [searchQuery, setSearchQuery] = useState('')
  const [locationFilter, setLocationFilter] = useState('all')
  const [minScore, setMinScore] = useState(0)
  const [sortBy, setSortBy] = useState('score')

  const resumeText = localStorage.getItem('resumeText') || ''

  const fetchJobs = async () => {
    if (!resumeText) {
      setError('Upload your resume first — then Roleflow can match you.')
      return
    }
    const loadingToast = toast.loading('Finding matches…')
    setLoading(true)
    setError('')
    try {
      const res = await fetch('http://127.0.0.1:8000/match-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume_text: resumeText }),
      })
      const data = await res.json()
      setJobs(data.jobs || [])
      setSearched(true)
      toast.success(`Found ${data.jobs?.length || 0} matches`, { id: loadingToast })
    } catch {
      setError('Couldn’t reach the server. Make sure the backend is running, then try again.')
      toast.error('Couldn’t reach the server — is the backend running?', { id: loadingToast })
    }
    setLoading(false)
  }

  const toggleSaveJob = (job) => {
    const jobId = `${job.title}-${job.company}`
    const isAlreadySaved = savedJobs.some(j => j.id === jobId)

    if (isAlreadySaved) {
      const updated = savedJobs.filter(j => j.id !== jobId)
      setSavedJobs(updated)
      localStorage.setItem('savedJobs', JSON.stringify(updated))
      toast('Removed from saved')
    } else {
      const updated = [...savedJobs, { ...job, id: jobId, savedAt: new Date().toISOString() }]
      setSavedJobs(updated)
      localStorage.setItem('savedJobs', JSON.stringify(updated))
      toast.success('Saved to your list')
    }
  }

  const isJobSaved = (job) => {
    const jobId = `${job.title}-${job.company}`
    return savedJobs.some(j => j.id === jobId)
  }

  // Extract unique locations from jobs
  const INDIAN_CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Bangalore', 'Hyderabad', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad', 'Surat', 'Jaipur', 'India']

  const availableLocations = useMemo(() => {
    const locations = new Set()
    jobs.forEach(job => {
      if (job.location) {
        if (job.location.toLowerCase().includes('remote')) locations.add('Remote')
        else locations.add(job.location)
      }
    })
    return ['all', 'Remote', 'India', ...Array.from(locations).filter(l => l !== 'Remote')]
  }, [jobs])

  // Filter + sort jobs
  const filteredJobs = useMemo(() => {
    let result = [...jobs]

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(job =>
        job.title?.toLowerCase().includes(q) ||
        job.company?.toLowerCase().includes(q) ||
        job.description?.toLowerCase().includes(q)
      )
    }

    if (locationFilter !== 'all') {
      if (locationFilter === 'Remote') {
        result = result.filter(job => job.location?.toLowerCase().includes('remote'))
      } else if (locationFilter === 'India') {
        result = result.filter(job =>
          INDIAN_CITIES.some(city => job.location?.toLowerCase().includes(city.toLowerCase()))
        )
      } else {
        result = result.filter(job => job.location === locationFilter)
      }
    }

    result = result.filter(job => (job.score || 0) >= minScore)

    if (sortBy === 'score') {
      result.sort((a, b) => (b.score || 0) - (a.score || 0))
    } else if (sortBy === 'title') {
      result.sort((a, b) => (a.title || '').localeCompare(b.title || ''))
    } else if (sortBy === 'company') {
      result.sort((a, b) => (a.company || '').localeCompare(b.company || ''))
    }

    return result
  }, [jobs, searchQuery, locationFilter, minScore, sortBy])

  const scoreColor = (score) => {
    if (score >= 8) return 'var(--sage)'
    if (score >= 6) return 'var(--ember-ink)'
    return 'var(--clay)'
  }

  const clearFilters = () => {
    setSearchQuery('')
    setLocationFilter('all')
    setMinScore(0)
    setSortBy('score')
    toast('Filters cleared')
  }

  const labelStyle = { color: 'var(--muted)', display: 'block', marginBottom: '0.35rem' }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16">

      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="t-mono" style={{ color: 'var(--muted)' }}>Matched, not guessed</p>
          <h1 className="t-hero" style={{ marginTop: '0.5rem', fontSize: 'clamp(2rem, 1.4rem + 3vw, 3.25rem)' }}>Job matches</h1>
          <p className="t-body" style={{ color: 'var(--muted)', marginTop: '1rem', maxWidth: '52ch' }}>
            Roleflow scores real open roles against your resume — and shows the reason behind every score.
          </p>
        </div>
        {savedJobs.length > 0 && (
          <span className="tag tag--muted nums shrink-0" style={{ marginTop: '0.35rem' }}>{savedJobs.length} saved</span>
        )}
      </header>

      {/* No resume yet — an invitation to act */}
      {!resumeText && (
        <div className="card" style={{ padding: 'clamp(1.5rem, 5vw, 2rem)', marginTop: '2rem' }}>
          <h2 className="t-h3">Upload your resume first</h2>
          <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.5rem' }}>
            Matches are scored against your resume, so there's nothing to match until one is uploaded.
          </p>
          <button onClick={() => navigate('/upload')} className="btn btn-primary w-full sm:w-auto" style={{ marginTop: '1.25rem' }}>
            Upload resume
          </button>
        </div>
      )}

      {/* First run — trigger the match */}
      {resumeText && !searched && (
        <button onClick={fetchJobs} disabled={loading} className="btn btn-primary w-full sm:w-auto" style={{ marginTop: '2rem' }}>
          {loading ? 'Finding matches…' : 'Find matches'}
        </button>
      )}

      {error && <p className="t-body" role="alert" style={{ color: 'var(--clay)', marginTop: '1rem' }}>{error}</p>}

      {loading && (
        <div style={{ marginTop: '2rem' }}>
          <p className="t-mono" style={{ color: 'var(--muted)' }}>Scanning roles and matching to your resume…</p>
        </div>
      )}

      {/* The Seen moment + result count */}
      {jobs.length > 0 && (
        <div className="flex items-center gap-3 flex-wrap" style={{ marginTop: '2rem' }}>
          <span className="tag tag--seen"><Check /> Seen</span>
          <span className="t-body" style={{ color: 'var(--muted)' }}>Read your resume — {jobs.length} roles scored.</span>
        </div>
      )}

      {/* Filters */}
      {jobs.length > 0 && (
        <div className="card" style={{ padding: '1.25rem', marginTop: '1.25rem' }}>
          <div className="flex items-center justify-between" style={{ marginBottom: '1rem' }}>
            <h3 className="t-mono" style={{ color: 'var(--muted)' }}>Filters</h3>
            <button onClick={clearFilters} className="link" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.85rem' }}>Clear all</button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="jm-search" className="t-mono" style={labelStyle}>Search</label>
              <input id="jm-search" type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Title, company…" className="field" />
            </div>

            <div>
              <label htmlFor="jm-loc" className="t-mono" style={labelStyle}>Location</label>
              <select id="jm-loc" value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} className="field">
                {availableLocations.map(loc => (
                  <option key={loc} value={loc}>{loc === 'all' ? 'All locations' : loc}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="jm-score" className="t-mono" style={labelStyle}>Minimum match: <span className="nums">{minScore}</span>/10</label>
              <input id="jm-score" type="range" min="0" max="10" value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} className="w-full" style={{ accentColor: 'var(--ember)', minHeight: 40 }} />
            </div>

            <div>
              <label htmlFor="jm-sort" className="t-mono" style={labelStyle}>Sort by</label>
              <select id="jm-sort" value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="field">
                <option value="score">Best match</option>
                <option value="title">Job title (A–Z)</option>
                <option value="company">Company (A–Z)</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Results header */}
      {jobs.length > 0 && (
        <div className="flex items-center justify-between gap-3" style={{ marginTop: '1.5rem' }}>
          <h2 className="t-h3">Showing <span className="nums">{filteredJobs.length}</span> of <span className="nums">{jobs.length}</span></h2>
          <button
            onClick={() => { setJobs([]); setSearched(false); toast('Ready for a new search') }}
            className="link"
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.85rem' }}
          >
            Search again
          </button>
        </div>
      )}

      {/* Job cards */}
      {filteredJobs.length > 0 && (
        <div className="flex flex-col gap-4" style={{ marginTop: '1rem' }}>
          {filteredJobs.map((job, i) => (
            <article key={i} className="card hover:[border-color:var(--muted)]" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)' }}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="t-h3">{job.title}</h3>
                  <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.25rem', fontSize: '0.9rem' }}>
                    {job.company}{job.location ? ` · ${job.location}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="rounded-xl text-center" style={{ border: `1px solid ${scoreColor(job.score)}`, padding: '0.4rem 0.7rem' }}>
                    <p className="nums" style={{ color: scoreColor(job.score), fontWeight: 700, fontSize: '1.25rem', lineHeight: 1 }}>{job.score ?? '—'}<span style={{ color: 'var(--muted)', fontSize: '0.8rem', fontWeight: 500 }}>/10</span></p>
                    <p className="t-mono" style={{ color: 'var(--muted)', fontSize: '0.6rem', marginTop: '0.2rem' }}>Match</p>
                  </div>
                  <button
                    onClick={() => toggleSaveJob(job)}
                    className="inline-flex items-center justify-center rounded-lg"
                    style={{ width: 48, height: 48, color: isJobSaved(job) ? 'var(--ember)' : 'var(--muted)' }}
                    aria-pressed={isJobSaved(job)}
                    aria-label={isJobSaved(job) ? 'Remove from saved' : 'Save this job'}
                    title={isJobSaved(job) ? 'Remove from saved' : 'Save this job'}
                  >
                    <Heart filled={isJobSaved(job)} />
                  </button>
                </div>
              </div>

              {job.description && (
                <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.85rem', fontSize: '0.92rem' }}>{job.description}</p>
              )}

              {job.why_good_fit && (
                <div className="rounded-xl" style={{ marginTop: '0.85rem', padding: '0.85rem', background: 'color-mix(in srgb, var(--sage) 8%, var(--surface))', border: '1px solid var(--sage)' }}>
                  <p className="t-mono" style={{ color: 'var(--sage)' }}>Why you fit</p>
                  <p className="t-body" style={{ color: 'var(--ink)', marginTop: '0.25rem', fontSize: '0.9rem' }}>{job.why_good_fit}</p>
                </div>
              )}

              {job.missing_skills && job.missing_skills.length > 0 && (
                <div style={{ marginTop: '0.85rem' }}>
                  <p className="t-mono" style={{ color: 'var(--muted)' }}>Skills to develop</p>
                  <div className="flex flex-wrap gap-2" style={{ marginTop: '0.5rem' }}>
                    {job.missing_skills.map((skill, j) => (
                      <span key={j} className="rounded-full" style={{ padding: '0.25rem 0.65rem', background: 'var(--surface-2)', border: '1px solid var(--line)', color: 'var(--muted)', fontSize: '0.8rem' }}>{skill}</span>
                    ))}
                  </div>
                </div>
              )}

              {job.url && (
                <a
                  href={job.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                  style={{ marginTop: '1rem' }}
                >
                  Apply <Arrow />
                </a>
              )}
            </article>
          ))}
        </div>
      )}

      {/* No jobs match the filters — invitation to loosen them */}
      {jobs.length > 0 && filteredJobs.length === 0 && (
        <div className="card text-center" style={{ padding: 'clamp(2rem, 6vw, 2.5rem)', marginTop: '1rem' }}>
          <h3 className="t-h3">No roles match these filters</h3>
          <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.5rem' }}>Loosen the score or clear a filter to see more.</p>
          <button onClick={clearFilters} className="btn btn-ghost" style={{ marginTop: '1.25rem' }}>Clear filters</button>
        </div>
      )}
    </div>
  )
}
