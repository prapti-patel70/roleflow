import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { getUserId } from '../userId'

export default function Dashboard() {
  const { isDark } = useTheme()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [resumeText, setResumeText] = useState('')
  const [wordCount, setWordCount] = useState(0)
  const [loading, setLoading] = useState(true)

  const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'
  const cardBg = isDark ? '#1E293B' : '#FFFFFF'
  const cardBorder = isDark ? '#334155' : '#BAE6FD'

  useEffect(() => {
    const loadResume = async () => {
      let text = localStorage.getItem('resumeText')

      if (!text) {
        try {
          const res = await fetch('http://127.0.0.1:8000/get-history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: getUserId() }),
          })
          const data = await res.json()
          if (data.resume_text) {
            text = data.resume_text
            localStorage.setItem('resumeText', text)
          }
        } catch (err) {
          console.error('Failed to load from Firebase', err)
        }
      }

      if (!text) {
        navigate('/upload')
      } else {
        setResumeText(text)
        setWordCount(text.split(' ').filter(w => w).length)
      }
      setLoading(false)
    }
    loadResume()
  }, [])

  // Personalized greeting based on time
  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const firstName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'there'

  const stats = [
    { label: 'Words in Resume', value: wordCount, icon: '📝', accent: '#0EA5E9' },
    { label: 'Characters', value: resumeText.length.toLocaleString(), icon: '🔤', accent: '#06B6D4' },
    { label: 'AI Features Ready', value: '4', icon: '⚡', accent: '#10B981' },
    { label: 'Status', value: 'Active', icon: '🚀', accent: '#F59E0B' },
  ]

  const actionCards = [
    { icon: '💼', title: 'Find Job Matches', desc: 'AI-matched jobs from real openings', path: '/jobs', accent: '#0EA5E9' },
    { icon: '🎤', title: 'Practice Interview', desc: 'Voice-based AI coaching', path: '/interview', accent: '#06B6D4' },
    { icon: '🔍', title: 'Rejection Autopsy', desc: 'Understand rejections deeply', path: '/rejection', accent: '#0EA5E9' },
    { icon: '🌱', title: 'Dream Job Roadmap', desc: '6-month personalized plan', path: '/dreamjob', accent: '#06B6D4' },
  ]

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-20 text-center animate-fade-in-up">
        <div className="text-6xl mb-4 animate-pulse">🚀</div>
        <p style={{ color: textSub }}>Loading your dashboard...</p>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-12 animate-fade-in-up">

      {/* Greeting Section */}
      <div className="mb-10">
        <p className="text-sm mb-1" style={{ color: textSub }}>{getGreeting()},</p>
        <h1 className="text-4xl font-bold mb-2" style={{ color: textMain }}>
          {firstName} 👋
        </h1>
        <p style={{ color: textSub }}>
          Welcome back! Your career command center is ready.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        {stats.map((stat, i) => (
          <div
            key={i}
            className={`rounded-xl p-5 border animate-fade-in-up delay-${(i + 1) * 100} hover-lift`}
            style={{
              backgroundColor: cardBg,
              borderColor: cardBorder,
              borderLeft: `3px solid ${stat.accent}`,
            }}
          >
            <div className="text-2xl mb-2">{stat.icon}</div>
            <div className="text-2xl font-bold mb-1" style={{ color: textMain }}>{stat.value}</div>
            <div className="text-xs" style={{ color: textSub }}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <h2 className="text-2xl font-bold mb-4" style={{ color: textMain }}>
        Quick Actions
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
        {actionCards.map((card, i) => (
          <div
            key={i}
            onClick={() => navigate(card.path)}
            className={`rounded-xl border p-6 cursor-pointer hover-lift animate-fade-in-up delay-${(i + 1) * 100}`}
            style={{ backgroundColor: cardBg, borderColor: cardBorder }}
          >
            <div className="flex items-start gap-4">
              <div
                className="text-3xl w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: `${card.accent}20` }}
              >
                {card.icon}
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-lg mb-1" style={{ color: textMain }}>{card.title}</h3>
                <p className="text-sm mb-2" style={{ color: textSub }}>{card.desc}</p>
                <span className="text-sm font-semibold" style={{ color: card.accent }}>
                  Open →
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Resume Preview */}
      <div
        className="rounded-xl border p-6 mb-10"
        style={{ backgroundColor: cardBg, borderColor: cardBorder }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold" style={{ color: textMain }}>📄 Your Resume</h2>
          <button
            onClick={() => navigate('/upload')}
            className="text-sm font-semibold px-4 py-2 rounded-full transition hover:opacity-80"
            style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
          >
            Upload New
          </button>
        </div>
        <div
          className="text-sm leading-relaxed max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg p-4"
          style={{
            color: textSub,
            backgroundColor: isDark ? '#0C1929' : '#F0F9FF',
          }}
        >
          {resumeText.slice(0, 800)}
          {resumeText.length > 800 && '...'}
        </div>
      </div>

      {/* Pro Tip Card */}
      <div
        className="rounded-xl p-6 text-center"
        style={{
          background: isDark
            ? 'linear-gradient(135deg, #1E293B 0%, #0C1929 100%)'
            : 'linear-gradient(135deg, #F0F9FF 0%, #E0F2FE 100%)',
          border: `1px solid ${cardBorder}`,
        }}
      >
        <div className="text-3xl mb-2">💡</div>
        <h3 className="font-bold mb-1" style={{ color: textMain }}>Pro Tip</h3>
        <p className="text-sm max-w-md mx-auto" style={{ color: textSub }}>
          Practice at least 3 interview questions daily. Consistency beats intensity for landing your dream job!
        </p>
      </div>

    </div>
  )
}