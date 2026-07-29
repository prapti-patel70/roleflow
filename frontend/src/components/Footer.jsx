import { Link } from 'react-router-dom'

const Mark = () => (
  <svg width="15" height="22" viewBox="0 0 16 24" fill="none" aria-hidden="true">
    <line x1="4" y1="2" x2="4" y2="22" stroke="var(--line)" strokeWidth="2" strokeLinecap="round" />
    <circle cx="4" cy="12" r="4" fill="var(--ember)" />
  </svg>
)

const FEATURES = [
  { to: '/upload', label: 'Upload resume' },
  { to: '/jobs', label: 'Job matches' },
  { to: '/interview', label: 'Interview' },
  { to: '/rejection', label: 'Rejection autopsy' },
  { to: '/dreamjob', label: 'Dream job' },
]
const COMPANY = ['About', 'Contact', 'Privacy', 'Terms']

const linkClass = 'inline-flex items-center transition-colors [color:var(--muted)] hover:[color:var(--ink)]'
const linkStyle = { minHeight: 44 }

export default function Footer() {
  return (
    <footer style={{ borderTop: '1px solid var(--line)', background: 'var(--paper)' }} className="mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">

        <div className="grid gap-8 sm:gap-10 grid-cols-1 sm:grid-cols-2 md:grid-cols-4">

          {/* Brand */}
          <div className="sm:col-span-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2"
              style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '1.35rem', letterSpacing: '-0.01em', color: 'var(--ink)' }}
            >
              <Mark />
              Roleflow
            </Link>
            <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.75rem', maxWidth: '34ch' }}>
              An AI career companion that reads your resume, explains your rejections, and helps you
              find the roles that fit.
            </p>
          </div>

          {/* Features */}
          <nav aria-label="Features">
            <h4 className="t-mono" style={{ color: 'var(--muted)', marginBottom: '0.5rem' }}>Features</h4>
            <ul>
              {FEATURES.map((f) => (
                <li key={f.to}>
                  <Link to={f.to} className={linkClass} style={linkStyle}>{f.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Company */}
          <nav aria-label="Company">
            <h4 className="t-mono" style={{ color: 'var(--muted)', marginBottom: '0.5rem' }}>Company</h4>
            <ul>
              {COMPANY.map((c) => (
                <li key={c}>
                  <a href="#" className={linkClass} style={linkStyle}>{c}</a>
                </li>
              ))}
            </ul>
          </nav>

        </div>

        <div style={{ borderTop: '1px solid var(--line)', marginTop: '2.5rem', paddingTop: '1.5rem' }}>
          <p className="t-body" style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
            © 2026 Roleflow — built by Prapti Patel
          </p>
        </div>

      </div>
    </footer>
  )
}
