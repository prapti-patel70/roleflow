import { Link } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'

export default function Home() {
  const { isDark } = useTheme()

 const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'
  const cardBg = isDark ? '#1E293B' : '#FFFFFF'
  const cardBorder = isDark ? '#334155' : '#BAE6FD'

  const features = [
   { icon: '◎', title: 'Voice Interview Simulator', desc: 'Practice interviews out loud and get AI feedback on your answers.', accent: '#0EA5E9', link: '/interview', status: 'live' },
    { icon: '◇', title: 'Rejection Autopsy', desc: 'Find out exactly why you got rejected and how to fix it.', accent: '#06B6D4', link: '/rejection', status: 'live' },
    { icon: '◐', title: 'Dream Job Roadmap', desc: 'Get a 6-month plan to become qualified for your dream job.', accent: '#0EA5E9', link: '/dreamjob', status: 'live' },
    { icon: '◆', title: 'Smart Job Matcher', desc: 'AI matches your resume to real open positions worldwide.', accent: '#06B6D4', link: '/jobs', status: 'live' },
    { icon: '◈', title: 'Job Market Pulse', desc: 'See which skills are in demand right now and what to learn next.', accent: '#0EA5E9', link: '#', status: 'soon' },
    { icon: '◉', title: 'Career DNA Profile', desc: 'Discover your career personality and get matched to jobs that fit your style.', accent: '#06B6D4', link: '#', status: 'soon' },
  ]

  return (
    <div className="max-w-5xl mx-auto px-6 py-16 animate-fade-in-up">

      {/* Hero Section */}
     <div className="text-center mb-16 animate-fade-in">
        <h1 className="text-5xl font-bold mb-4" style={{ color: textMain }}>
          Find Your Dream Job with <span style={{ color: '#0EA5E9' }}>AI</span>
        </h1>
        <p className="text-lg mb-8" style={{ color: textSub }}>
          Upload your resume and let AI match you with the perfect jobs,
          tailor your applications, and prepare you for interviews.
        </p>
        <Link
          to="/upload"
          className="inline-block font-bold py-4 px-10 rounded-xl text-lg transition hover:opacity-90"
          style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
        >
          Upload Resume — Get Started
        </Link>
      </div>

      {/* Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {features.map((f, i) => (
          <div
            key={i}
            className={`rounded-xl p-6 border animate-fade-in-up hover-lift delay-${(i + 1) * 100}`}

            style={{
              backgroundColor: cardBg,
              borderColor: cardBorder,
              borderTop: `3px solid ${f.accent}`,
            }}
          >
           {f.status === 'soon' && (
              <span className="absolute top-3 right-3 text-xs font-bold px-2 py-1 rounded-full" style={{ backgroundColor: '#F59E0B', color: '#FFFFFF' }}>
                Coming Soon
              </span>
            )}
            <div className="text-3xl mb-3" style={{ color: f.accent }}>{f.icon}</div>
            <h3 className="font-bold text-lg mb-2" style={{ color: textMain }}>{f.title}</h3>
            <p className="text-sm" style={{ color: textSub }}>{f.desc}</p>
          </div>
        ))}
      </div>

    </div>
  )
}