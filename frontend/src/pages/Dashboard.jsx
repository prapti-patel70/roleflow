import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { getUserId } from '../userId'

export default function Dashboard() {
  const { isDark } = useTheme()
  const navigate = useNavigate()
  const [resumeText, setResumeText] = useState('')
  const [wordCount, setWordCount] = useState(0)

  
  useEffect(() => {
    const loadResume = async () => {
      let text = localStorage.getItem('resumeText')
     const textMain = isDark ? '#F1F5F9' : '#0F172A'
     const textSub = isDark ? '#94A3B8' : '#64748B'
     const cardBg = isDark ? '#1E293B' : '#FFFFFF'
     const cardBorder = isDark ? '#334155' : '#BAE6FD'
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
    }
    loadResume()
  }, [])

  const stats = [
    { label: 'Words Found', value: wordCount, icon: '📝' },
    { label: 'Characters', value: resumeText.length, icon: '🔤' },
    { label: 'Status', value: 'Ready ✅', icon: '🚀' },
  ]

  const actionCards = [
    { icon: '💼', title: 'Find Job Matches', desc: 'See jobs that match your resume', path: '/jobs' },
    { icon: '🗣️', title: 'Practice Interview', desc: 'Prepare with AI voice coaching', path: '/interview' },
    { icon: '🪞', title: 'Rejection Autopsy', desc: 'Analyze why you got rejected', path: '/rejection' },
    { icon: '🌱', title: 'Dream Job Roadmap', desc: 'Plan your path to your dream job', path: '/dreamjob' },
    { icon: '📄', title: 'Upload New Resume', desc: 'Start over with a new resume', path: '/upload' },
  ]

  return (
    <div className="max-w-5xl mx-auto px-6 py-12 animate-fade-in-up">

      <div className="mb-10">
        <h1 className="text-4xl font-bold mb-2" style={{ color: textMain }}>📊 Your Dashboard</h1>
        <p style={{ color: textSub }}>Resume uploaded successfully! Here's what we found.</p>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-10">
        {stats.map((stat, i) => (
          <div
            key={i}
            className="rounded-xl p-6 border text-center"
            style={{ backgroundColor: cardBg, borderColor: cardBorder }}
          >
            <div className="text-3xl mb-2">{stat.icon}</div>
            <div className="text-2xl font-bold mb-1" style={{ color: textMain }}>{stat.value}</div>
            <div className="text-sm" style={{ color: textSub }}>{stat.label}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border p-6 mb-10" style={{ backgroundColor: cardBg, borderColor: cardBorder }}>
        <h2 className="text-xl font-bold mb-4" style={{ color: textMain }}>📄 Resume Preview</h2>
        <div
          className="text-sm leading-relaxed max-h-48 overflow-y-auto whitespace-pre-wrap"
          style={{ color: textSub }}
        >
          {resumeText.slice(0, 1000)}...
        </div>
      </div>

      <h2 className="text-xl font-bold mb-4" style={{ color: textMain }}>
        What would you like to do next?
      </h2>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {actionCards.map((card, i) => (
          <div
            key={i}
            onClick={() => navigate(card.path)}
            className="rounded-xl border p-5 cursor-pointer transition hover:-translate-y-1"
            style={{ backgroundColor: cardBg, borderColor: cardBorder }}
          >
            <div className="text-2xl mb-2">{card.icon}</div>
            <h3 className="font-bold mb-1" style={{ color: textMain }}>{card.title}</h3>
            <p className="text-xs" style={{ color: textSub }}>{card.desc}</p>
          </div>
        ))}
      </div>

    </div>
  )
}