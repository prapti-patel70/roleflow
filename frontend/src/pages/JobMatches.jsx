import { useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigate } from 'react-router-dom'

export default function JobMatches() {
  const { isDark } = useTheme()
  const navigate = useNavigate()
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)

  const resumeText = localStorage.getItem('resumeText') || ''

  const fetchJobs = async () => {
    if (!resumeText) {
      setError('Please upload your resume first.')
      return
    }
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
    } catch (err) {
      setError('Something went wrong. Make sure the backend is running.')
    }
    setLoading(false)
  }

  const scoreColor = (score) => {
    if (score >= 8) return '#5FBB8A'
    if (score >= 6) return '#D6A05C'
    return '#E08B8B'
  }

 const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'
  const cardBg = isDark ? '#1E293B' : '#FFFFFF'
  const cardBorder = isDark ? '#334155' : '#BAE6FD'
 const inputBg = isDark ? '#0C1929' : '#F0F9FF'
  return (
    <div className="max-w-4xl mx-auto px-6 py-12 animate-fade-in-up">
      <h1 className="text-4xl font-bold mb-2" style={{ color: textMain }}>Job Matches</h1>
      <p className="mb-8" style={{ color: textSub }}>
        AI will analyze your resume and find the best matching jobs for you.
      </p>

     {!resumeText && (
        <div className="rounded-xl border p-6 mb-6 text-center" style={{ backgroundColor: cardBg, borderColor: cardBorder }}>
          <p className="font-semibold mb-3" style={{ color: '#D6A05C' }}>No resume uploaded yet</p>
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
          {loading ? 'Finding your best job matches...' : 'Find My Job Matches'}
        </button>
      )}

      {error && <p className="mb-4" style={{ color: '#E08B8B' }}>{error}</p>}

      {loading && (
        <div className="text-center py-12">
          <p style={{ color: textSub }}>Scanning jobs and matching to your profile...</p>
        </div>
      )}

      {jobs.length > 0 && (
        <div>
          <h2 className="text-xl font-bold mb-4" style={{ color: textMain }}>
            Found {jobs.length} matches for you
          </h2>

          <div className="space-y-4">
            {jobs.map((job, i) => (
              <div key={i} className="rounded-xl border p-6 transition hover:-translate-y-1" style={{ backgroundColor: cardBg, borderColor: cardBorder }}>

                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="text-lg font-bold" style={{ color: textMain }}>{job.title}</h3>
                    <p className="text-sm" style={{ color: textSub }}>{job.company} - {job.location}</p>
                  </div>
                  <div className="rounded-xl border px-4 py-2 text-center" style={{ borderColor: scoreColor(job.score), backgroundColor: innerBg }}>
                    <p className="text-2xl font-bold" style={{ color: scoreColor(job.score) }}>{job.score}/10</p>
                    <p className="text-xs" style={{ color: textSub }}>Match</p>
                  </div>
                </div>

                <p className="text-sm mb-4" style={{ color: textSub }}>{job.description}</p>
                

                {job.why_good_fit && (
                  <div className="rounded-lg p-3 mb-3" style={{ backgroundColor: innerBg, border: '1px solid #5FBB8A' }}>
                    <p className="text-sm" style={{ color: textMain }}>
                      <span style={{ fontWeight: 'bold', color: '#5FBB8A' }}>Why you fit: </span>
                      {job.why_good_fit}
                    </p>
                  </div>
                )}

                {job.missing_skills && job.missing_skills.length > 0 && (
                  <div className="rounded-lg p-3 mb-3" style={{ backgroundColor: innerBg, border: '1px solid #D6A05C' }}>
                    <p className="text-sm font-bold mb-1" style={{ color: '#D6A05C' }}>Skills to develop:</p>
                    <div className="flex flex-wrap gap-2">
                      {job.missing_skills.map((skill, j) => (
                        <span key={j} className="text-xs px-2 py-1 rounded-full" style={{ backgroundColor: isDark ? '#3A3556' : '#F0EBDD', color: '#D6A05C' }}>
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                

             {job.url && (
                  <a href={job.url}
                target="_blank"
                    rel="noopener noreferrer"
                     className="inline-block text-sm font-bold px-6 py-2 rounded-lg transition hover:opacity-90"
                     style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
                  >
                    Apply Now
                  </a>
                )}
                
                

              </div>
            ))}
          </div>

          <button
            onClick={() => { setJobs([]); setSearched(false) }}
            className="w-full mt-6 border py-3 rounded-xl font-semibold transition"
            style={{ borderColor: cardBorder, color: textSub }}
          >
            Search Again
          </button>
        </div>
      )}
    </div>
  )
}
