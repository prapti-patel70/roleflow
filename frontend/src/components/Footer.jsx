import { Link } from 'react-router-dom'
import { BrandMark } from './icons'

const FEATURES = [
  { to: '/upload', label: 'Upload resume' },
  { to: '/jobs', label: 'Job matches' },
  { to: '/interview', label: 'Interview' },
  { to: '/rejection', label: 'Rejection autopsy' },
  { to: '/dreamjob', label: 'Dream job' },
]
const COMPANY = [
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
]

const linkClass = 'foot-link inline-flex items-center'
const linkStyle = { minHeight: 44, color: 'var(--muted)' }

export default function Footer() {
  return (
    <footer className="mt-20" style={{ background: 'var(--paper)' }}>
      <div className="footer-glowline" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="glass" style={{ borderRadius: 20, padding: 'clamp(1.25rem, 4vw, 2.25rem)' }}>

          <div className="grid gap-8 sm:gap-10 grid-cols-1 sm:grid-cols-2 md:grid-cols-4">

            {/* Brand */}
            <div className="sm:col-span-2">
              <Link
                to="/"
                className="inline-flex items-center gap-2"
                style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '1.35rem', letterSpacing: '-0.01em', color: 'var(--ink)' }}
              >
                <BrandMark />
                Roleflow
              </Link>
              <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.75rem', maxWidth: '34ch' }}>
                An AI career companion that reads your resume, explains your rejections, and helps you
                find the roles that fit.
              </p>
            </div>

            {/* Features */}
            <nav aria-label="Features">
              <h4 className="t-mono" style={{ color: 'var(--ember-ink)', marginBottom: '0.5rem' }}>Features</h4>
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
              <h4 className="t-mono" style={{ color: 'var(--ember-ink)', marginBottom: '0.5rem' }}>Company</h4>
              <ul>
                {COMPANY.map((c) => (
                  <li key={c.to}>
                    <Link to={c.to} className={linkClass} style={linkStyle}>{c.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>

          </div>

          <div
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            style={{ borderTop: '1px solid var(--glass-line)', marginTop: '2rem', paddingTop: '1.25rem' }}
          >
            <p className="t-body" style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
              © 2026 Roleflow — built by Prapti Patel
            </p>
            <p className="t-mono" style={{ color: 'var(--muted)', opacity: 0.7 }}>
              A brighter next step
            </p>
          </div>

        </div>
      </div>
    </footer>
  )
}
