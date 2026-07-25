import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { getUserId } from '../userId'

const svg = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' }
const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" {...svg} strokeWidth={2.6}>
    <path d="M20 6L9 17l-5-5" />
  </svg>
)
const Arrow = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...svg} strokeWidth={1.7}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

export default function Profile() {
  const { isDark, toggle } = useTheme()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)

  // If not logged in
  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <h1 className="t-hero" style={{ fontSize: 'clamp(2rem, 1.4rem + 3vw, 3.25rem)' }}>Log in first</h1>
        <p className="t-body" style={{ color: 'var(--muted)', marginTop: '1rem', maxWidth: '46ch' }}>
          You need to be logged in to see your profile.
        </p>
        <button onClick={() => navigate('/login')} className="btn btn-primary w-full sm:w-auto" style={{ marginTop: '1.5rem' }}>Log in</button>
      </div>
    )
  }

  // Real per-user signals we actually persist
  const savedJobs = JSON.parse(localStorage.getItem('savedJobs') || '[]')
  const hasResume = !!localStorage.getItem('resumeText')
  const userId = getUserId()

  const handleLogout = async () => {
    await logout()
    toast.success('Logged out')
    navigate('/')
  }

  const handleClearData = () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      toast('Click again to confirm')
      setTimeout(() => setConfirmDelete(false), 3000)
      return
    }
    localStorage.clear()
    toast.success('All local data cleared')
    setTimeout(() => window.location.reload(), 1000)
  }

  const displayName = user.displayName || user.email?.split('@')[0] || 'User'
  const memberSince = user.metadata?.creationTime
    ? new Date(user.metadata.creationTime).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Recently'

  const signInMethod = user.providerData[0]?.providerId === 'google.com' ? 'Google' : 'Email'

  // The single forward move, chosen from what she's actually done
  const nextStep = !hasResume
    ? { to: '/upload', label: 'Upload your resume', hint: 'Everything after this is about you.' }
    : savedJobs.length === 0
    ? { to: '/jobs', label: 'Find roles that fit', hint: 'See which openings match, and why.' }
    : { to: '/rejection', label: 'Understand a rejection', hint: 'Turn a silent “no” into something you can fix.' }

  const quickActions = [
    { label: 'Dashboard', to: '/dashboard' },
    { label: 'Upload resume', to: '/upload' },
    { label: 'Job matches', to: '/jobs' },
    { label: 'Interview', to: '/interview' },
    { label: 'Rejection autopsy', to: '/rejection' },
    { label: 'Dream job', to: '/dreamjob' },
  ]

  const infoRows = [
    { label: 'Display name', value: displayName },
    { label: 'Email', value: user.email },
    { label: 'Sign-in method', value: signInMethod },
    { label: 'User ID', value: `${userId.slice(0, 20)}…`, mono: true },
  ]

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16">

      {/* Header — identity */}
      <div className="card flex items-center gap-4" style={{ padding: 'clamp(1.25rem, 4vw, 1.75rem)' }}>
        {user.photoURL ? (
          <img src={user.photoURL} alt="" className="rounded-full shrink-0" style={{ width: 72, height: 72, border: '2px solid var(--ember)' }} />
        ) : (
          <div className="rounded-full shrink-0 flex items-center justify-center" style={{ width: 72, height: 72, background: 'var(--ember)', color: '#fff', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.75rem' }}>
            {displayName.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="t-h2" style={{ overflowWrap: 'anywhere' }}>{displayName}</h1>
          <p className="t-body" style={{ color: 'var(--muted)', fontSize: '0.9rem', overflowWrap: 'anywhere' }}>{user.email}</p>
          <p className="t-mono" style={{ color: 'var(--muted)', marginTop: '0.35rem' }}>Member since {memberSince}</p>
        </div>
      </div>

      {/* Acknowledgment */}
      <p className="t-body" style={{ color: 'var(--muted)', marginTop: '1.25rem', maxWidth: '54ch' }}>
        You've started breaking the silence. Here's where you are — and the next move.
      </p>

      {/* Progress — honest signals, framed as her journey */}
      <div className="card" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.25rem' }}>
        <h2 className="t-mono" style={{ color: 'var(--muted)' }}>Your progress</h2>

        {/* Resume */}
        <div className="flex items-center justify-between gap-3" style={{ marginTop: '1rem' }}>
          <div className="min-w-0">
            <p className="t-body" style={{ color: 'var(--ink)', fontWeight: 600 }}>Resume</p>
            <p className="t-body" style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{hasResume ? 'Roleflow has read it in full.' : 'Not uploaded yet.'}</p>
          </div>
          {hasResume
            ? <span className="tag tag--seen shrink-0"><Check /> Seen</span>
            : <span className="tag tag--muted shrink-0">No resume</span>}
        </div>

        {/* Roles watching */}
        <div className="flex items-center justify-between gap-3" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--line)' }}>
          <div className="min-w-0">
            <p className="t-body" style={{ color: 'var(--ink)', fontWeight: 600 }}>Roles you're watching</p>
            <p className="t-body" style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{savedJobs.length === 0 ? 'None saved yet.' : 'Saved from your matches.'}</p>
          </div>
          <span className="nums shrink-0" style={{ color: savedJobs.length ? 'var(--sage)' : 'var(--muted)', fontWeight: 700, fontSize: '1.75rem', lineHeight: 1 }}>{savedJobs.length}</span>
        </div>

        {/* Next step */}
        <Link
          to={nextStep.to}
          className="card-link group flex items-center justify-between gap-3"
          style={{ marginTop: '1.25rem', padding: '1rem', border: '1px solid var(--line)', borderRadius: 12 }}
        >
          <div className="min-w-0">
            <p className="t-mono" style={{ color: 'var(--ember-ink)' }}>Next step</p>
            <p className="t-body" style={{ color: 'var(--ink)', fontWeight: 600, marginTop: '0.15rem' }}>{nextStep.label}</p>
            <p className="t-body" style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{nextStep.hint}</p>
          </div>
          <span className="shrink-0 arrow-nudge" style={{ color: 'var(--muted)' }}><Arrow /></span>
        </Link>
      </div>

      {/* Account info */}
      <div className="card" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.5rem' }}>
        <h2 className="t-mono" style={{ color: 'var(--muted)' }}>Account</h2>
        <div style={{ marginTop: '0.5rem' }}>
          {infoRows.map((row, i) => (
            <div key={row.label} className="flex justify-between items-center gap-3" style={{ padding: '0.85rem 0', borderTop: i ? '1px solid var(--line)' : 'none' }}>
              <span className="t-body" style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{row.label}</span>
              <span className={row.mono ? 'nums' : ''} style={{ color: 'var(--ink)', fontSize: '0.9rem', fontFamily: row.mono ? 'var(--font-mono)' : 'inherit', overflowWrap: 'anywhere', textAlign: 'right' }}>{row.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Preferences */}
      <div className="card flex items-center justify-between gap-3" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.5rem' }}>
        <div>
          <p className="t-body" style={{ color: 'var(--ink)', fontWeight: 600 }}>Appearance</p>
          <p className="t-body" style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Currently {isDark ? 'dark' : 'light'}</p>
        </div>
        <button onClick={toggle} className="btn btn-ghost shrink-0">{isDark ? 'Switch to light' : 'Switch to dark'}</button>
      </div>

      {/* Quick actions */}
      <div className="card" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.5rem' }}>
        <h2 className="t-mono" style={{ color: 'var(--muted)' }}>Go to</h2>
        <div className="grid grid-cols-2 gap-3" style={{ marginTop: '1rem' }}>
          {quickActions.map((a) => (
            <Link key={a.to} to={a.to} className="btn btn-ghost w-full">{a.label}</Link>
          ))}
        </div>
      </div>

      {/* Danger zone */}
      <div className="card" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.5rem', borderColor: 'var(--clay)' }}>
        <h2 className="t-mono" style={{ color: 'var(--clay)' }}>Danger zone</h2>
        <div className="flex flex-col gap-3" style={{ marginTop: '1rem' }}>
          <button
            onClick={handleClearData}
            className="btn w-full"
            style={{ background: confirmDelete ? 'var(--clay)' : 'transparent', color: confirmDelete ? '#fff' : 'var(--clay)', border: '1px solid var(--clay)' }}
          >
            {confirmDelete ? 'Click again to confirm' : 'Clear all local data'}
          </button>
          <button onClick={handleLogout} className="btn btn-danger w-full">Log out</button>
        </div>
      </div>

    </div>
  )
}
