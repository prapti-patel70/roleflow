import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTheme } from '../context/ThemeContext'

export default function RejectionAutopsy() {
  const { isDark } = useTheme()
  const [jobDesc, setJobDesc] = useState('')
  const [resumeText, setResumeText] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'
  const cardBg = isDark ? '#1E293B' : '#FFFFFF'
  const cardBorder = isDark ? '#334155' : '#BAE6FD'
 const inputBg = isDark ? '#0C1929' : '#F0F9FF'
  const handleAnalyze = async () => {
    if (!jobDesc.trim() || !resumeText.trim()) {
      setError('Please fill in both fields.')
      return
    }
    const loadingToast = toast.loading('Analyzing your rejection...')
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
      toast.success('Analysis complete!', { id: loadingToast })
    } catch {
      setError('Something went wrong. Make sure the backend is running.')
      toast.error('Something went wrong. Please try again.', { id: loadingToast })
    }
    setLoading(false)
  }

  const inputStyle = {
    backgroundColor: inputBg,
    borderColor: cardBorder,
    color: textMain,
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-12 animate-fade-in-up">
      <h1 className="text-4xl font-bold mb-2" style={{ color: textMain }}>🪞 Rejection Autopsy</h1>
      <p className="mb-10" style={{ color: textSub }}>
        Paste the job description and your resume. AI will tell you exactly why you got rejected and how to fix it.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div>
          <label className="block font-semibold mb-2" style={{ color: textMain }}>📋 Job Description</label>
          <textarea
            className="w-full rounded-xl border p-4 text-sm h-40 resize-none focus:outline-none transition"
            style={inputStyle}
            placeholder="Paste the job description here..."
            value={jobDesc}
            onChange={e => setJobDesc(e.target.value)}
          />
        </div>
        <div>
          <label className="block font-semibold mb-2" style={{ color: textMain }}>📄 Your Resume</label>
          <textarea
            className="w-full rounded-xl border p-4 text-sm h-40 resize-none focus:outline-none transition"
            style={inputStyle}
            placeholder="Paste your resume text here..."
            value={resumeText}
            onChange={e => setResumeText(e.target.value)}
          />
        </div>
      </div>

      {error && <p className="mb-4" style={{ color: '#E08B8B' }}>{error}</p>}

      <button
        onClick={handleAnalyze}
        disabled={loading}
        className="w-full font-bold py-4 rounded-xl text-lg transition hover:opacity-90 disabled:opacity-50 mb-10"
        style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
      >
        {loading ? '🔍 Analyzing...' : '🔍 Analyze My Rejection'}
      </button>

      {result && (
        <div className="rounded-xl border p-6" style={{ backgroundColor: cardBg, borderColor: cardBorder }}>
          <h2 className="text-2xl font-bold mb-6" style={{ color: textMain }}>🔬 Autopsy Results</h2>

          <div
            className="rounded-xl p-4 mb-6"
            style={{ backgroundColor: isDark ? '#3A2640' : '#FDF0F0', border: '1px solid #E0A8A8' }}
          >
            <h3 className="font-bold mb-1" style={{ color: '#D67B7B' }}>⚠️ Primary Reason for Rejection</h3>
            <p style={{ color: textMain }}>{result.primary_reason}</p>
          </div>

          {result.all_issues && result.all_issues.length > 0 && (
            <div className="mb-6">
              <h3 className="font-bold mb-3" style={{ color: textMain }}>📌 All Issues Found</h3>
              <div className="space-y-2">
                {result.all_issues.map((issue, i) => (
                  <div key={i} className="flex gap-3 p-3 rounded-lg" style={{ backgroundColor: isDark ? '#1E1B2E' : '#FFFFFF' }}>
                    <span style={{ color: '#D67B7B' }}>✗</span>
                    <p className="text-sm" style={{ color: textSub }}>{issue}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.fix_plan_steps && result.fix_plan_steps.length > 0 && (
            <div>
              <h3 className="font-bold mb-3" style={{ color: textMain }}>✅ Your Fix Plan</h3>
              <div className="space-y-2">
                {result.fix_plan_steps.map((step, i) => (
                  <div key={i} className="flex gap-3 p-3 rounded-lg" style={{ backgroundColor: isDark ? '#1E1B2E' : '#FFFFFF' }}>
                    <span style={{ color: '#5FBB8A' }}>{i + 1}.</span>
                    <p className="text-sm" style={{ color: textSub }}>{step}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}