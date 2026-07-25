import { useState } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/upload', label: 'Upload resume' },
  { to: '/jobs', label: 'Job matches' },
  { to: '/interview', label: 'Interview' },
  { to: '/rejection', label: 'Rejection autopsy' },
  { to: '/dreamjob', label: 'Dream job' },
]

const svg = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }

const SunIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...svg}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)
const MoonIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...svg}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
)
const MenuIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...svg}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
)
const CloseIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...svg}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)
const UserIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...svg}>
    <circle cx="12" cy="8" r="3.2" />
    <path d="M5 20a7 7 0 0 1 14 0" />
  </svg>
)
const Mark = () => (
  <svg width="16" height="24" viewBox="0 0 16 24" fill="none" aria-hidden="true">
    <line x1="4" y1="2" x2="4" y2="22" stroke="var(--line)" strokeWidth="2" strokeLinecap="round" />
    <circle cx="4" cy="12" r="4" fill="var(--ember)" />
  </svg>
)

export default function Navbar() {
  const { isDark, toggle } = useTheme()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const handleLogout = async () => {
    setOpen(false)
    await logout()
    navigate('/')
  }

  const iconBtn = 'inline-flex items-center justify-center rounded-lg'
  const iconBtnSize = { width: 48, height: 48 }
  const linkStyle = ({ isActive }) => ({
    color: isActive ? 'var(--ink)' : 'var(--muted)',
    background: isActive ? 'var(--surface-2)' : 'transparent',
  })

  return (
    <nav
      className="sticky top-0 z-40 border-b"
      style={{ background: 'var(--paper)', borderColor: 'var(--line)' }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-2" style={{ height: 64 }}>
          {/* Brand */}
          <Link
            to="/"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 shrink-0 rounded-lg"
            style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '1.35rem', letterSpacing: '-0.01em', color: 'var(--ink)' }}
          >
            <Mark />
            Roleflow
          </Link>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-1">
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                className="px-3 py-2 rounded-lg text-sm font-medium"
                style={linkStyle}
              >
                {l.label}
              </NavLink>
            ))}
          </div>

          {/* Right cluster */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={toggle}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className={iconBtn}
              style={{ ...iconBtnSize, color: 'var(--muted)' }}
            >
              {isDark ? <SunIcon /> : <MoonIcon />}
            </button>

            {/* Desktop auth */}
            <div className="hidden md:flex items-center gap-1.5">
              {user ? (
                <>
                  <button
                    onClick={() => navigate('/profile')}
                    className="inline-flex items-center gap-2 px-3 rounded-lg text-sm font-medium"
                    style={{ height: 48, color: 'var(--ink)' }}
                  >
                    <UserIcon />
                    {user.email?.split('@')[0]}
                  </button>
                  <button onClick={handleLogout} className="btn btn-ghost">Log out</button>
                </>
              ) : (
                <button onClick={() => navigate('/login')} className="btn btn-primary">Log in</button>
              )}
            </div>

            {/* Hamburger (mobile only) */}
            <button
              className={`md:hidden ${iconBtn}`}
              style={{ ...iconBtnSize, color: 'var(--ink)' }}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>

        {/* Mobile panel */}
        {open && (
          <div id="mobile-menu" className="md:hidden pb-4 fade">
            <div className="flex flex-col gap-1 pt-2 border-t" style={{ borderColor: 'var(--line)' }}>
              {LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.to === '/'}
                  onClick={() => setOpen(false)}
                  className="flex items-center px-3 rounded-lg text-base font-medium"
                  style={({ isActive }) => ({
                    minHeight: 48,
                    color: isActive ? 'var(--ink)' : 'var(--muted)',
                    background: isActive ? 'var(--surface-2)' : 'transparent',
                  })}
                >
                  {l.label}
                </NavLink>
              ))}

              <div className="mt-2 pt-3 border-t flex flex-col gap-2" style={{ borderColor: 'var(--line)' }}>
                {user ? (
                  <>
                    <button
                      onClick={() => { setOpen(false); navigate('/profile') }}
                      className="btn btn-ghost w-full"
                      style={{ justifyContent: 'flex-start' }}
                    >
                      <UserIcon />
                      {user.email?.split('@')[0]}
                    </button>
                    <button onClick={handleLogout} className="btn btn-ghost w-full">Log out</button>
                  </>
                ) : (
                  <button
                    onClick={() => { setOpen(false); navigate('/login') }}
                    className="btn btn-primary w-full"
                  >
                    Log in
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}
