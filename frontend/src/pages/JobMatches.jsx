import { useState, useMemo } from 'react'
import toast from 'react-hot-toast'
import { useTheme } from '../context/ThemeContext'
import { useNavigate } from 'react-router-dom'

export default function JobMatches() {
  const { isDark } = useTheme()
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
  const [countryFilter, setCountryFilter] = useState('all')
  const [minScore, setMinScore] = useState(0)
  const [sortBy, setSortBy] = useState('score')

  const resumeText = localStorage.getItem('resumeText') || ''

  const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'
  const cardBg = isDark ? '#1E293B' : '#FFFFFF'
  const cardBorder = isDark ? '#334155' : '#BAE6FD'
  const innerBg = isDark ? '#0C1929' : '#F0F9FF'

  const fetchJobs = async () => {
    if (!resumeText) {
      setError('Please upload your resume first.')
      return
    }
    const loadingToast = toast.loading('Finding your best job matches...')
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
      toast.success(`Found ${data.jobs?.length || 0} matches!`, { id: loadingToast })
    } catch (err) {
      setError('Something went wrong. Make sure the backend is running.')
      toast.error('Something went wrong. Please try again.', { id: loadingToast })
    }
    setLoading(false)
  }

  const toggleSaveJob = (job, index) => {
    const jobId = `${job.title}-${job.company}`
    const isAlreadySaved = savedJobs.some(j => j.id === jobId)

    if (isAlreadySaved) {
      const updated = savedJobs.filter(j => j.id !== jobId)
      setSavedJobs(updated)
      localStorage.setItem('savedJobs', JSON.stringify(updated))
      toast('Removed from saved jobs', { icon: '💔' })
    } else {
      const updated = [...savedJobs, { ...job, id: jobId, savedAt: new Date().toISOString() }]
      setSavedJobs(updated)
      localStorage.setItem('savedJobs', JSON.stringify(updated))
      toast.success('Saved to your list! 💖')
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

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(job =>
        job.title?.toLowerCase().includes(q) ||
        job.company?.toLowerCase().includes(q) ||
        job.description?.toLowerCase().includes(q)
      )
    }

    // Location filter
   // Location filter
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

    // Score filter
    result = result.filter(job => (job.score || 0) >= minScore)

    // Sort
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
    if (score >= 8) return '#10B981'
    if (score >= 6) return '#F59E0B'
    return '#EF4444'
  }

  const clearFilters = () => {
    setSearchQuery('')
    setLocationFilter('all')
    setMinScore(0)
    setSortBy('score')
    toast('Filters cleared', { icon: '✨' })
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-12 animate-fade-in-up">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-4xl font-bold" style={{ color: textMain }}>💼 Job Matches</h1>
        {savedJobs.length > 0 && (
          <span
            className="text-sm font-semibold px-4 py-2 rounded-full"
            style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
          >
            💖 {savedJobs.length} saved
          </span>
        )}
      </div>
      <p className="mb-8" style={{ color: textSub }}>
        AI will analyze your resume and find the best matching jobs for you.
      </p>

      {!resumeText && (
        <div
          className="rounded-xl border p-6 mb-6 text-center"
          style={{ backgroundColor: cardBg, borderColor: cardBorder }}
        >
          <p className="font-semibold mb-3" style={{ color: '#F59E0B' }}>
            ⚠️ No resume uploaded yet
          </p>
          <button
            onClick={() => navigate('/upload')}
            className="font-bold py-3 px-8 rounded-xl transition hover:opacity-90"
            style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
          >
            Upload Resume First
          </button>
        </div>
      )}

      {resumeText && !searched && (
        <button
          onClick={fetchJobs}
          disabled={loading}
          className="w-full font-bold py-4 rounded-xl text-lg transition hover:opacity-90 disabled:opacity-50 mb-8"
          style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
        >
          {loading ? '🔍 Finding your best job matches...' : '🔍 Find My Job Matches'}
        </button>
      )}

      {error && <p className="mb-4" style={{ color: '#EF4444' }}>{error}</p>}

      {loading && (
        <div className="text-center py-12">
          <div className="text-5xl mb-4 animate-pulse">🔎</div>
          <p style={{ color: textSub }}>Scanning jobs and matching to your profile...</p>
        </div>
      )}

      {/* Filters Bar */}
      {jobs.length > 0 && (
        <div
          className="rounded-xl border p-5 mb-6"
          style={{ backgroundColor: cardBg, borderColor: cardBorder }}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold" style={{ color: textMain }}>🎯 Filters</h3>
            <button
              onClick={clearFilters}
              className="text-xs font-semibold hover:opacity-70"
              style={{ color: '#0EA5E9' }}
            >
              Clear all
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold mb-1 block" style={{ color: textSub }}>
                🔍 Search
              </label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, company..."
                className="w-full px-3 py-2 rounded-lg text-sm focus:outline-none"
                style={{
                  backgroundColor: innerBg,
                  color: textMain,
                  border: `1px solid ${cardBorder}`,
                }}
              />
            </div>

            <div>
              <label className="text-xs font-semibold mb-1 block" style={{ color: textSub }}>
                📍 Location
              </label>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm focus:outline-none"
                style={{
                  backgroundColor: innerBg,
                  color: textMain,
                  border: `1px solid ${cardBorder}`,
                }}
              >
                {availableLocations.map(loc => (
                  <option key={loc} value={loc}>{loc === 'all' ? 'All Locations' : loc}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold mb-1 block" style={{ color: textSub }}>
                ⭐ Minimum Match Score: {minScore}/10
              </label>
              <input
                type="range"
                min="0"
                max="10"
                value={minScore}
                onChange={(e) => setMinScore(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <label className="text-xs font-semibold mb-1 block" style={{ color: textSub }}>
                📊 Sort By
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm focus:outline-none"
                style={{
                  backgroundColor: innerBg,
                  color: textMain,
                  border: `1px solid ${cardBorder}`,
                }}
              >
                <option value="score">Best Match</option>
                <option value="title">Job Title (A-Z)</option>
                <option value="company">Company (A-Z)</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Results Header */}
      {jobs.length > 0 && (
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold" style={{ color: textMain }}>
            Showing {filteredJobs.length} of {jobs.length} jobs
          </h2>
          <button
            onClick={() => { setJobs([]); setSearched(false); toast('Ready for new search') }}
            className="text-sm font-semibold hover:opacity-70"
            style={{ color: '#0EA5E9' }}
          >
            🔄 Search Again
          </button>
        </div>
      )}

      {/* Job Cards */}
      {filteredJobs.length > 0 && (
        <div className="space-y-4">
          {filteredJobs.map((job, i) => (
            <div
              key={i}
              className="rounded-xl border p-6 hover-lift"
              style={{ backgroundColor: cardBg, borderColor: cardBorder }}
            >
              <div className="flex items-start justify-between mb-3 gap-3">
                <div className="flex-1">
                  <h3 className="text-lg font-bold" style={{ color: textMain }}>{job.title}</h3>
                  <p className="text-sm" style={{ color: textSub }}>
                    🏢 {job.company} · 📍 {job.location}
                  </p>
                </div>
                <div className="flex flex-col gap-2 items-end">
                  <div
                    className="rounded-xl border px-4 py-2 text-center"
                    style={{ borderColor: scoreColor(job.score), backgroundColor: innerBg }}
                  >
                    <p className="text-2xl font-bold" style={{ color: scoreColor(job.score) }}>
                      {job.score}/10
                    </p>
                    <p className="text-xs" style={{ color: textSub }}>Match</p>
                  </div>
                  <button
                    onClick={() => toggleSaveJob(job, i)}
                    className="text-2xl transition hover:scale-110"
                    title={isJobSaved(job) ? 'Remove from saved' : 'Save this job'}
                  >
                    {isJobSaved(job) ? '💖' : '🤍'}
                  </button>
                </div>
              </div>

              <p className="text-sm mb-4" style={{ color: textSub }}>{job.description}</p>

              {job.why_good_fit && (
                <div
                  className="rounded-lg p-3 mb-3"
                  style={{ backgroundColor: innerBg, border: '1px solid #10B981' }}
                >
                  <p className="text-sm" style={{ color: textMain }}>
                    <span style={{ fontWeight: 'bold', color: '#10B981' }}>✨ Why you fit: </span>
                    {job.why_good_fit}
                  </p>
                </div>
              )}

              {job.missing_skills && job.missing_skills.length > 0 && (
                <div
                  className="rounded-lg p-3 mb-3"
                  style={{ backgroundColor: innerBg, border: '1px solid #F59E0B' }}
                >
                  <p className="text-sm font-bold mb-1" style={{ color: '#F59E0B' }}>
                    📚 Skills to develop:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {job.missing_skills.map((skill, j) => (
                      <span
                        key={j}
                        className="text-xs px-2 py-1 rounded-full"
                        style={{
                          backgroundColor: isDark ? '#334155' : '#FEF3C7',
                          color: '#F59E0B',
                        }}
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {job.url && (

                <a
                
                  href={job.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-sm font-bold px-6 py-2 rounded-lg transition hover:opacity-90"
                  style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
                >
                  Apply Now →
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Empty Filter State */}
      {jobs.length > 0 && filteredJobs.length === 0 && (
        <div
          className="rounded-xl border p-10 text-center"
          style={{ backgroundColor: cardBg, borderColor: cardBorder }}
        >
          <div className="text-5xl mb-4">🔍</div>
          <h3 className="font-bold mb-2" style={{ color: textMain }}>No jobs match your filters</h3>
          <p className="text-sm mb-4" style={{ color: textSub }}>Try adjusting or clearing your filters</p>
          <button
            onClick={clearFilters}
            className="font-bold px-6 py-2 rounded-xl transition hover:opacity-90"
            style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
          >
            Clear Filters
          </button>
        </div>
      )}
    </div>
  )
}