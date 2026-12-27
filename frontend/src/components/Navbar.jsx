import { useState } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { useTheme } from '../context/theme-context'
import { useAuth } from '../context/auth-context'
import { BrandMark, IconClose, IconMenu, IconMoon, IconSun, IconUser } from './icons'
import PageBackdrop from './PageBackdrop'
import Spotlight from './Spotlight'

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/upload', label: 'Upload resume' },
  { to: '/jobs', label: 'Job matches' },
  { to: '/interview', label: 'Interview' },
  { to: '/rejection', label: 'Rejection autopsy' },
  { to: '/dreamjob', label: 'Dream job' },
]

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
    background: isActive ? 'color-mix(in srgb, var(--ink) 10%, transparent)' : 'transparent',
  })

  return (
    <>
      {/* Faded desk scene behind every page except Home */}
      <PageBackdrop />
      {/* Moves the glass light under your pointer or finger */}
      <Spotlight />

      <nav className="sticky top-0 z-40 glass-bar">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between gap-2" style={{ height: 64 }}>
            {/* Brand */}
            <Link
              to="/"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 shrink-0 rounded-lg"
              style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '1.35rem', letterSpacing: '-0.01em', color: 'var(--ink)' }}
            >
              <BrandMark />
              Roleflow
            </Link>

            {/* Desktop links */}
            <div className="hidden md:flex items-center gap-1">
              {LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.to === '/'}
                  className="nav-link px-3 py-2 rounded-lg text-sm font-medium"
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
                {isDark ? <IconSun /> : <IconMoon />}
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
                      <IconUser />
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
                {open ? <IconClose /> : <IconMenu />}
              </button>
            </div>
          </div>

          {/* Mobile panel */}
          {open && (
            <div id="mobile-menu" className="md:hidden pb-4 fade">
              <div className="flex flex-col gap-1 pt-2 border-t" style={{ borderColor: 'var(--glass-line)' }}>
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
                      background: isActive ? 'color-mix(in srgb, var(--ink) 10%, transparent)' : 'transparent',
                    })}
                  >
                    {l.label}
                  </NavLink>
                ))}

                <div className="mt-2 pt-3 border-t flex flex-col gap-2" style={{ borderColor: 'var(--glass-line)' }}>
                  {user ? (
                    <>
                      <button
                        onClick={() => { setOpen(false); navigate('/profile') }}
                        className="btn btn-ghost w-full"
                        style={{ justifyContent: 'flex-start' }}
                      >
                        <IconUser />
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
    </>
  )
}
