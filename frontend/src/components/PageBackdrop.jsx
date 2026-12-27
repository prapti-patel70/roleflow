import { useLocation } from 'react-router-dom'
import { useTheme } from '../context/theme-context'

// Set to false to turn the background scene off on every page.
const SHOW_BACKDROP = true

function Plant({ style }) {
  return (
    <svg viewBox="0 0 100 160" aria-hidden="true" style={{ position: 'absolute', ...style }}>
      <path d="M50 160C40 110 10 90 8 40c30 10 44 50 42 120z" fill="#3d5a3a" />
      <path d="M52 160C60 100 90 80 94 20c-34 14-46 60-42 140z" fill="#4c6b45" />
      <path d="M50 160C48 100 52 60 50 0c-10 50-8 110 0 160z" fill="#35502f" />
    </svg>
  )
}

// A soft desk scene behind every page except Home.
// All positioning is inline, so it is always fixed and never pushes content down.
export default function PageBackdrop() {
  const { pathname } = useLocation()
  const { isDark } = useTheme()
  if (!SHOW_BACKDROP || pathname === '/') return null

  return (
    <div
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none', overflow: 'hidden' }}
    >
      {/* lamp glow */}
      <div
        style={{
          position: 'absolute',
          inset: '-20%',
          background: 'radial-gradient(closest-side at 80% 12%, var(--lamp, rgba(255,184,107,0.3)), transparent)',
        }}
      />
      {/* plants */}
      <Plant style={{ left: '-2%', top: '14%', width: 'clamp(140px, 22vw, 320px)', opacity: isDark ? 0.35 : 0.16, filter: 'blur(5px)' }} />
      <Plant style={{ right: '2%', bottom: '-2%', width: 'clamp(120px, 18vw, 260px)', opacity: isDark ? 0.28 : 0.12, filter: 'blur(5px)' }} />
      {/* fade toward the bottom so text and footer stay clean */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(transparent 50%, var(--paper) 100%)',
        }}
      />
    </div>
  )
}
