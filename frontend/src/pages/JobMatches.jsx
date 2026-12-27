import { useState, useMemo } from 'react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { API_URL } from '../api'
import { IconArrow, IconCheck, IconHeart } from '../components/icons'
import PageHero from '../components/PageHero'

const PERKS = [
  { t: 'Real open roles', d: 'Scored against your resume' },
  { t: 'A reason for every score', d: 'See why it fits' },
  { t: 'Filter and save', d: 'Keep the ones you like' },
]

// Illustrative cards only (clearly marked "Example") — not real listings.
const EXAMPLES = [
  { title: 'Backend Developer', meta: 'Remote · Full-time', score: 9, x: 0, y: 8, r: -4, d: 1.2, tags: ['Python', 'APIs', 'SQL'] },
  { title: 'Frontend Engineer', meta: 'Hybrid · Full-time', score: 7, x: 18, y: 138, r: 3, d: 0.8, tags: ['React', 'CSS'] },
  { title: 'Data Analyst', meta: 'On-site · Contract', score: 6, x: -10, y: 262, r: -2, d: 0.5, tags: ['Excel', 'SQL'] },
]

const ringColor = (score) => (score >= 8 ? '#3f7a4f' : score >= 6 ? '#c4501f' : '#a83545')

function Ring({ score }) {
  const n = Number(score)
  const has = Number.isFinite(n)
  return (
    <div className="jm-ring" style={{ '--p': has ? n * 10 : 0, '--c': has ? ringColor(n) : '#a39886' }} aria-label={has ? `Match ${n} out of 10` : 'No score'}>
      <b>{has ? n : '—'}<small>/10</small></b>
    </div>
  )
}

export default function JobMatches() {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const [openWhy, setOpenWhy] = useState({})
  const [savedJobs, setSavedJobs] = useState(() => {
    return JSON.parse(localStorage.getItem('savedJobs') || '[]')
  })

  // Filter states
  const [searchQuery, setSearchQuery] = useState('')
  const [locationFilter, setLocationFilter] = useState('all')
  const [minScore, setMinScore] = useState(0)
  const [sortBy, setSortBy] = useState('score')

  const resumeText = localStorage.getItem('resumeText') || ''
  const [preferredLocation, setPreferredLocation] = useState(() => localStorage.getItem('preferredLocation') || '')
  const [locationNote, setLocationNote] = useState('')

  const fetchJobs = async () => {
    if (!resumeText) {
      setError('Upload your resume first — then Roleflow can match you.')
      return
    }
    if (!preferredLocation.trim()) {
      setError('Add the job location you want, such as Mumbai or California.')
      return
    }
    localStorage.setItem('preferredLocation', preferredLocation.trim())
    const loadingToast = toast.loading('Finding matches…')
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_URL}/match-jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume_text: resumeText, preferred_location: preferredLocation.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Request failed")
      setJobs(data.jobs || [])
      setLocationNote(data.location_note || '')
      setSearched(true)
      toast.success(`Found ${data.jobs?.length || 0} matches`, { id: loadingToast })
    } catch (err) {
      const message = err instanceof Error && err.message && err.message !== "Failed to fetch" ? err.message : 'Couldn’t reach the server. Make sure the backend is running, then try again.'
      setError(message)
      toast.error(message, { id: loadingToast })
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
    const indiaListed = jobs.some(job => INDIAN_CITIES.some(city => (job.location || '').toLowerCase().includes(city.toLowerCase())))
    return ['all', 'Remote', ...(indiaListed ? ['India'] : []), ...Array.from(locations).filter(l => l !== 'Remote')]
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

  const clearFilters = () => {
    setSearchQuery('')
    setLocationFilter('all')
    setMinScore(0)
    setSortBy('score')
    toast('Filters cleared')
  }

  const searchAgain = () => {
    setJobs([])
    setSearched(false)
    setOpenWhy({})
    toast('Ready for a new search')
  }

  const labelStyle = { color: 'var(--muted)', display: 'block', marginBottom: '0.35rem' }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">

      <PageHero
        eyebrow="Job matches"
        title={<>Roles that <span className="hl">actually fit you.</span></>}
        sub="Roleflow scores real open roles against your resume — and shows the reason behind every score. No endless scrolling."
        perks={PERKS}
        side="MATCHED, NOT GUESSED"
        actions={
          <>
            {!resumeText ? (
              <button onClick={() => navigate('/upload')} className="btn btn-primary btn-cta">
                Upload resume
                <span className="btn-cta__arrow" aria-hidden="true"><IconArrow /><IconArrow /></span>
              </button>
            ) : !searched ? (
              <button onClick={fetchJobs} disabled={loading} className="btn btn-primary btn-cta">
                {loading ? 'Finding matches…' : 'Find my matches'}
                <span className="btn-cta__arrow" aria-hidden="true"><IconArrow /><IconArrow /></span>
              </button>
            ) : (
              <button onClick={searchAgain} className="btn btn-ghost">Search again</button>
            )}
            {savedJobs.length > 0 && (
              <span className="glass pg-pill nums">{savedJobs.length} saved</span>
            )}
          </>
        }
      >
        <div className="jm-stack">
          {!(searched && jobs.length > 0) && EXAMPLES.map((e, i) => (
            <div key={e.title} className="jm-mini" style={{ '--x': e.x, '--y': e.y, '--r': e.r, '--d': e.d, zIndex: 3 - i }}>
              <span className="jm-ex">Example</span>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4>{e.title}</h4>
                  <p>{e.meta}</p>
                  <div className="flex flex-wrap gap-1" style={{ marginTop: '0.55rem' }}>
                    {e.tags.map((t) => <span key={t} className="jm-chip" style={{ fontSize: '0.68rem', padding: '0.12rem 0.5rem' }}>{t}</span>)}
                  </div>
                </div>
                <Ring score={e.score} />
              </div>
            </div>
          ))}
          <div className="glass rf-chip"><span className="rf-dot" /> Scored against your resume</div>
        </div>
      </PageHero>

      <div style={{ marginTop: 'clamp(2.5rem, 6vw, 4rem)' }}>

        {!resumeText && (
          <div className="glass" style={{ padding: 'clamp(1.25rem, 4vw, 1.75rem)', borderRadius: 18, maxWidth: 640 }}>
            <h2 className="t-h3">Upload your resume first</h2>
            <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.5rem' }}>
              Matches are scored against your resume, so there's nothing to match until one is uploaded.
            </p>
          </div>
        )}


        {resumeText && (
          <div className="glass" style={{ padding: '1.1rem 1.25rem', borderRadius: 18, maxWidth: 640, marginBottom: '1.25rem' }}>
            <label htmlFor="job-preferred-location" className="t-mono" style={{ color: 'var(--muted)', display: 'block', marginBottom: '0.35rem' }}>Preferred job location</label>
            <input id="job-preferred-location" className="field" value={preferredLocation} onChange={(e) => setPreferredLocation(e.target.value)} placeholder="City or country, such as Mumbai or California" />
          </div>
        )}

        {error && <p className="t-body" role="alert" style={{ color: 'var(--clay)' }}>{error}</p>}

        {loading && (
          <p className="t-mono" style={{ color: 'var(--muted)' }}>Scanning roles and matching to your resume…</p>
        )}

        {searched && !loading && jobs.length === 0 && !error && (
          <div className="glass" style={{ padding: '1.25rem 1.5rem', borderRadius: 18, maxWidth: 640 }}>
            <h2 className="t-h3">No close matches came back</h2>
            <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.4rem' }}>No listing in this location was close to the field on your resume. Try another location, or search again in a moment.</p>
          </div>
        )}

        {/* The Seen moment + result count */}
        {jobs.length > 0 && (
          <div className="flex items-center gap-3 flex-wrap">
            <span className="tag tag--seen"><IconCheck /> Seen</span>
            <span className="t-body" style={{ color: 'var(--muted)' }}>Read your resume — {jobs.length} roles scored.</span>
          </div>
        )}

        {jobs.length > 0 && locationNote && (
          <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.75rem', maxWidth: 720 }}>{locationNote}</p>
        )}

        {/* Filters */}
        {jobs.length > 0 && (
          <div className="glass" style={{ padding: '1.25rem', marginTop: '1.25rem', borderRadius: 18 }}>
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
            <button onClick={searchAgain} className="link" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.85rem' }}>
              Search again
            </button>
          </div>
        )}

        {/* Job cards: cream paper with a score ring */}
        {filteredJobs.length > 0 && (
          <div className="grid gap-5 lg:grid-cols-2" style={{ marginTop: '1.25rem' }}>
            {filteredJobs.map((job, i) => {
              const id = `${job.title}-${job.company}-${i}`
              const showWhy = !!openWhy[id]
              const hasWhy = job.why_good_fit || (job.missing_skills && job.missing_skills.length > 0)
              return (
                <article key={id} className={`jm-card rise d${Math.min(i + 1, 6)}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3>{job.title}</h3>
                      <p className="jm-meta">{job.company}{job.location ? ` · ${job.location}` : ''}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Ring score={job.score} />
                      <button
                        onClick={() => toggleSaveJob(job)}
                        className="inline-flex items-center justify-center rounded-lg"
                        style={{ width: 44, height: 44, color: isJobSaved(job) ? '#d6492a' : '#6a5e4e' }}
                        aria-pressed={isJobSaved(job)}
                        aria-label={isJobSaved(job) ? 'Remove from saved' : 'Save this job'}
                        title={isJobSaved(job) ? 'Remove from saved' : 'Save this job'}
                      >
                        <IconHeart fill={isJobSaved(job) ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </div>

                  {job.description && <p className="jm-desc">{job.description}</p>}

                  {hasWhy && (
                    <button
                      type="button"
                      className="jm-link"
                      aria-expanded={showWhy}
                      onClick={() => setOpenWhy((o) => ({ ...o, [id]: !o[id] }))}
                    >
                      {showWhy ? 'Hide why this fits' : 'Why this fits'}
                      <IconArrow />
                    </button>
                  )}

                  {showWhy && (
                    <div className="fade">
                      {job.why_good_fit && (
                        <div className="jm-why">
                          <p className="t-mono">Why you fit</p>
                          <p style={{ marginTop: '0.25rem', fontSize: '0.9rem', color: '#3b332a' }}>{job.why_good_fit}</p>
                        </div>
                      )}
                      {job.missing_skills && job.missing_skills.length > 0 && (
                        <div style={{ marginTop: '0.85rem' }}>
                          <p className="t-mono" style={{ color: '#6a5e4e' }}>Skills to develop</p>
                          <div className="flex flex-wrap gap-2" style={{ marginTop: '0.5rem' }}>
                            {job.missing_skills.map((skill, j) => (
                              <span key={j} className="jm-chip">{skill}</span>
                            ))}
                          </div>
                        </div>
                      )}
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
                      Apply <IconArrow />
                    </a>
                  )}
                </article>
              )
            })}
          </div>
        )}

        {/* No jobs match the filters — invitation to loosen them */}
        {jobs.length > 0 && filteredJobs.length === 0 && (
          <div className="glass text-center" style={{ padding: 'clamp(2rem, 6vw, 2.5rem)', marginTop: '1rem', borderRadius: 18 }}>
            <h3 className="t-h3">No roles match these filters</h3>
            <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.5rem' }}>Loosen the score or clear a filter to see more.</p>
            <button onClick={clearFilters} className="btn btn-ghost" style={{ marginTop: '1.25rem' }}>Clear filters</button>
          </div>
        )}
      </div>
    </div>
  )
}
