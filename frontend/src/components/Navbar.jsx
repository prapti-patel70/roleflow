import { Link, useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'

export default function Navbar() {
  const { isDark, toggle } = useTheme()
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <nav
      className="border-b px-6 py-4 transition-colors duration-300"
      style={{
       backgroundColor: isDark ? '#0C1929' : '#F0F9FF',
        borderColor: isDark ? '#334155' : '#BAE6FD',
      }}
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <Link to="/" className="font-bold text-xl" style={{ color: '#0EA5E9' }}>
          🚀 Roleflow
        </Link>

        <div className="flex gap-6 text-sm items-center">
          {[
            { to: '/', label: 'Home' },
            { to: '/upload', label: 'Upload Resume' },
            { to: '/jobs', label: 'Job Matches' },
            { to: '/interview', label: 'Interview' },
            { to: '/rejection', label: 'Rejection Autopsy' },
            { to: '/dreamjob', label: 'Dream Job' },
          ].map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="transition hover:opacity-70"
              style={{ color: isDark ? '#94A3B8' : '#64748B' }}
            >
              {link.label}
            </Link>
          ))}

          {user ? (
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate('/profile')}
                className="text-sm font-semibold hover:opacity-70 transition"
                style={{ color: isDark ? '#94A3B8' : '#64748B' }}
              >
                👤 {user.email?.split('@')[0]}
              </button>
              <button
                onClick={handleLogout}
                className="px-4 py-2 rounded-full text-sm font-semibold transition hover:opacity-90"
                style={{ backgroundColor: '#EF4444', color: '#FFFFFF' }}
              >
                Log Out
              </button>
            </div>
          ) : (
            <button
              onClick={() => navigate('/login')}
              className="px-4 py-2 rounded-full text-sm font-semibold transition hover:opacity-90"
              style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
            >
              Log In
            </button>
          )}

          <button
            onClick={toggle}
            className="ml-2 px-4 py-2 rounded-full text-sm font-semibold transition-colors duration-300"
            style={{
              backgroundColor: isDark ? '#22D3EE' : '#0EA5E9',
              color: '#FFFFFF',
            }}
          >
            {isDark ? '☀️ Light' : '🌙 Dark'}
          </button>
        </div>
      </div>
    </nav>
  )
}