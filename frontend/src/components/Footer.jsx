import { Link } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'

export default function Footer() {
  const { isDark } = useTheme()

  const bg = isDark ? '#0C1929' : '#F0F9FF'
  const border = isDark ? '#334155' : '#BAE6FD'
  const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'

  return (
    <footer style={{ backgroundColor: bg, borderTop: `1px solid ${border}` }} className="mt-20">
      <div className="max-w-6xl mx-auto px-6 py-12 animate-fade-in-up">

        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">

          <div className="md:col-span-2">
            <Link to="/" style={{ color: '#0EA5E9' }} className="text-xl font-bold">
              Roleflow
            </Link>
            <p style={{ color: textSub }} className="mt-3 text-sm max-w-xs leading-relaxed">
              Your AI career companion — smarter job hunts, tailored resumes, and dream job roadmaps.
            </p>
          </div>

          <div>
            <h4 style={{ color: textMain }} className="font-bold text-sm mb-3 uppercase tracking-wide">Features</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/upload" style={{ color: textSub }}>Upload Resume</Link></li>
              <li><Link to="/jobs" style={{ color: textSub }}>Job Matches</Link></li>
              <li><Link to="/interview" style={{ color: textSub }}>Interview</Link></li>
              <li><Link to="/dreamjob" style={{ color: textSub }}>Dream Job</Link></li>
            </ul>
          </div>

          <div>
            <h4 style={{ color: textMain }} className="font-bold text-sm mb-3 uppercase tracking-wide">Company</h4>
            <ul className="space-y-2 text-sm">
              <li><a href="#" style={{ color: textSub }}>About</a></li>
              <li><a href="#" style={{ color: textSub }}>Contact</a></li>
              <li><a href="#" style={{ color: textSub }}>Privacy</a></li>
              <li><a href="#" style={{ color: textSub }}>Terms</a></li>
            </ul>
          </div>

        </div>

        <div style={{ borderTop: `1px solid ${border}` }} className="pt-6 text-center">
          <p style={{ color: textSub }} className="text-xs">
            © 2026 Roleflow · Powered by Groq AI
          </p>
        </div>

      </div>
    </footer>
  )
}
