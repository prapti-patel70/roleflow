import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTheme } from '../context/ThemeContext'

export default function DreamJob() {
  const { isDark } = useTheme()
  const [dreamJob, setDreamJob] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const resumeText = localStorage.getItem('resumeText') || ''

  const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'
  const cardBg = isDark ? '#1E293B' : '#FFFFFF'
  const cardBorder = isDark ? '#334155' : '#BAE6FD'
  const inputBg = isDark ? '#1E1B2E' : '#FFFFFF'

  const handleGenerate = async () => {
    if (!dreamJob.trim()) return setError('Please describe your dream job.')
    if (!resumeText) return setError('Please upload your resume first.')
    const loadingToast = toast.loading('Building your roadmap...')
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
       toast.success('Roadmap ready!', { id: loadingToast })
    } catch {
      setError('Something went wrong. Make sure the backend is running.')
      toast.error('Something went wrong. Please try again.', { id: loadingToast })
    }
    
    setLoading(false)
  }

  const monthAccents = ['#0EA5E9', '#B8A6E8', '#5FBB8A']

  return (
    <div className="max-w-4xl mx-auto px-6 py-12 animate-fade-in-up">
      <h1 className="text-4xl font-bold mb-2" style={{ color: textMain }}>🌱 Dream Job Roadmap</h1>
      <p className="mb-10" style={{ color: textSub }}>
        Tell us your dream job — even if you are not qualified yet. AI will build you a 6-month plan to get there.
      </p>

      <div className="rounded-xl border p-6 mb-6" style={{ backgroundColor: cardBg, borderColor: cardBorder }}>
        <label className="block font-semibold mb-3" style={{ color: textMain }}>💼 What is your dream job?</label>
        <textarea
          className="w-full rounded-xl border p-4 text-sm h-28 resize-none focus:outline-none transition"
          style={{ backgroundColor: inputBg, borderColor: cardBorder, color: textMain }}
          placeholder="e.g. Senior Machine Learning Engineer at Google working on AI products..."
          value={dreamJob}
          onChange={e => setDreamJob(e.target.value)}
        />
        {!resumeText && (
          <p className="text-sm mt-2" style={{ color: '#D6A05C' }}>
            ⚠️ No resume found. Please upload your resume first for a personalised roadmap.
          </p>
        )}
      </div>

      {error && <p className="mb-4" style={{ color: '#E08B8B' }}>{error}</p>}

      <button
        onClick={handleGenerate}
        disabled={loading}
        className="w-full font-bold py-4 rounded-xl text-lg transition hover:opacity-90 disabled:opacity-50 mb-10"
        style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
      >
        {loading ? '🗺️ Building your roadmap...' : '🗺️ Generate My 6-Month Roadmap'}
      </button>

      {result && (
        <div>
          <div className="rounded-xl border p-6 mb-6" style={{ backgroundColor: cardBg, borderColor: cardBorder }}>
            <h2 className="text-2xl font-bold mb-2" style={{ color: textMain }}>🎯 Your Personal Roadmap</h2>
            {result.current_fit && (
              <p style={{ color: textSub }}>
                <span style={{ color: '#D6A05C', fontWeight: 'bold' }}>Current Fit: </span>
                {result.current_fit}
              </p>
            )}
            {result.goal && (
              <p className="mt-1" style={{ color: textSub }}>
                <span style={{ color: '#5FBB8A', fontWeight: 'bold' }}>Goal: </span>
                {result.goal}
              </p>
            )}
          </div>

          {result.months && result.months.map((month, i) => (
            <div
              key={i}
              className="rounded-xl p-6 mb-4 border"
              style={{
                backgroundColor: cardBg,
                borderColor: cardBorder,
                borderLeft: `4px solid ${monthAccents[i % 3]}`,
              }}
            >
              <h3 className="text-lg font-bold mb-3" style={{ color: textMain }}>📅 {month.period}</h3>
              <p className="mb-3" style={{ color: textSub }}>{month.focus}</p>

              {month.actions && (
                <div className="space-y-2">
                  {month.actions.map((action, j) => (
                    <div key={j} className="flex gap-2 items-start">
                      <span style={{ color: '#5FBB8A' }}>✓</span>
                      <p className="text-sm" style={{ color: textSub }}>{action}</p>
                    </div>
                  ))}
                </div>
              )}

              {month.milestone && (
                <div
                  className="mt-3 rounded-lg px-4 py-2"
                  style={{ backgroundColor: isDark ? '#1E1B2E' : '#FFFFFF' }}
                >
                  <p className="text-sm font-semibold" style={{ color: '#D6A05C' }}>
                    🏆 Milestone: {month.milestone}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
