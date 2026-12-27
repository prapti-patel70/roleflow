import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { IconArrow } from '../components/icons'


function authMessage(err) {
  const code = err?.code || ''
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'Email or password is incorrect.'
  }
  if (code.includes('email-already-in-use')) return 'An account already exists for this email.'
  if (code.includes('weak-password')) return 'Use a password with at least 6 characters.'
  if (code.includes('invalid-email')) return 'Enter a valid email address.'
  if (code.includes('popup-closed-by-user')) return 'Google sign-in was closed before it finished.'
  if (code.includes('network-request-failed')) return 'Could not reach the sign-in service. Check your connection and try again.'
  return (err?.message || 'Sign-in failed.').replace('Firebase: ', '')
}

export default function Login() {
  const { login, signup, loginWithGoogle } = useAuth()
  const navigate = useNavigate()

  const [isSignup, setIsSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (isSignup) {
        await signup(email, password)
      } else {
        await login(email, password)
      }
      navigate('/dashboard')
    } catch (err) {
      setError(authMessage(err))
    }
    setLoading(false)
  }

  const handleGoogle = async () => {
    setError('')
    setLoading(true)
    try {
      await loginWithGoogle()
      navigate('/dashboard')
    } catch (err) {
      setError(authMessage(err))
    }
    setLoading(false)
  }

  const labelStyle = { color: 'var(--muted)', display: 'block', marginBottom: '0.35rem' }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-16 lg-wrap">
      <div className="lg-stage">
        <div className="lg-sheet" aria-hidden="true" />

        <div className="glass lg-card rise">
          <span className="glass pg-pill" style={{ marginBottom: '1rem' }}><i />{isSignup ? 'Sign up' : 'Log in'}</span>
          <h1 className="t-h2">{isSignup ? 'Create your account' : <>Welcome <span className="hl">back</span></>}</h1>
          <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.35rem' }}>
            {isSignup ? 'Set up your account to start.' : 'Log in to pick up where you left off.'}
          </p>

          <button onClick={handleGoogle} disabled={loading} className="btn btn-ghost w-full" style={{ marginTop: '1.5rem' }}>
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.1 29.3 35 24 35c-6.1 0-11-4.9-11-11s4.9-11 11-11c2.8 0 5.3 1 7.3 2.7l5.7-5.7C33.5 6.5 29 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5 43.5 34.8 43.5 24c0-1.2-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 19 13 24 13c2.8 0 5.3 1 7.3 2.7l5.7-5.7C33.5 6.5 29 4.5 24 4.5c-7.7 0-14.3 4.4-17.7 10.2z" />
              <path fill="#4CAF50" d="M24 43.5c5 0 9.5-1.9 12.9-5.1l-6-5c-1.9 1.4-4.4 2.1-6.9 2.1-5.3 0-9.7-3.6-11.3-8.5l-6.6 5.1C9.5 39.1 16.2 43.5 24 43.5z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.4-2.4 4.4-4.5 5.8l6 5C40.5 35.5 43.5 30.3 43.5 24c0-1.2-.1-2.4-.4-3.5z" />
            </svg>
            Continue with Google
          </button>

          <div className="lg-divider">
            <i />
            <span className="t-mono" style={{ color: 'var(--muted)' }}>or</span>
            <i />
          </div>

          <form onSubmit={handleSubmit}>
            <label htmlFor="email" className="t-mono" style={labelStyle}>Email</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field"
              style={{ marginBottom: '1rem' }}
              placeholder="you@example.com"
            />

            <label htmlFor="password" className="t-mono" style={labelStyle}>Password</label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field"
              placeholder="••••••••"
            />

            {error && <p className="t-body" role="alert" style={{ color: 'var(--clay)', marginTop: '1rem', fontSize: '0.9rem' }}>{error}</p>}

            <button type="submit" disabled={loading} className="btn btn-primary btn-cta w-full" style={{ marginTop: '1.25rem' }}>
              {loading ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}
              <span className="btn-cta__arrow" aria-hidden="true"><IconArrow /><IconArrow /></span>
            </button>
          </form>

          <p className="t-body" style={{ color: 'var(--muted)', marginTop: '1.5rem', fontSize: '0.9rem', textAlign: 'center' }}>
            {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              onClick={() => setIsSignup(!isSignup)}
              className="link"
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem' }}
            >
              {isSignup ? 'Log in' : 'Sign up'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}