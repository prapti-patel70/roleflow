import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { isDark } = useTheme()
  const { login, signup, loginWithGoogle } = useAuth()
  const navigate = useNavigate()

  const [isSignup, setIsSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

 const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'
  const cardBg = isDark ? '#1E293B' : '#FFFFFF'
  const cardBorder = isDark ? '#334155' : '#BAE6FD'
 const inputBg = isDark ? '#0C1929' : '#F0F9FF'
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
      setError(err.message.replace('Firebase: ', ''))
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
      setError(err.message.replace('Firebase: ', ''))
    }
    setLoading(false)
  }

  return (
    <div className="max-w-md mx-auto px-6 py-16 animate-fade-in-up">
      <div className="rounded-2xl border p-8" style={{ backgroundColor: cardBg, borderColor: cardBorder }}>
        <h1 className="text-3xl font-bold mb-2 text-center" style={{ color: textMain }}>
          {isSignup ? 'Create Account' : 'Welcome Back'}
        </h1>
        <p className="text-center mb-6" style={{ color: textSub }}>
          {isSignup ? 'Sign up to start your job search journey' : 'Log in to continue your job search'}
        </p>

        <button
          onClick={handleGoogle}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 font-semibold py-3 rounded-xl border mb-4 transition hover:opacity-90"
          style={{ backgroundColor: inputBg, borderColor: cardBorder, color: textMain }}
        >
          <svg width="20" height="20" viewBox="0 0 48 48">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.1 29.3 35 24 35c-6.1 0-11-4.9-11-11s4.9-11 11-11c2.8 0 5.3 1 7.3 2.7l5.7-5.7C33.5 6.5 29 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5 43.5 34.8 43.5 24c0-1.2-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 19 13 24 13c2.8 0 5.3 1 7.3 2.7l5.7-5.7C33.5 6.5 29 4.5 24 4.5c-7.7 0-14.3 4.4-17.7 10.2z"/>
            <path fill="#4CAF50" d="M24 43.5c5 0 9.5-1.9 12.9-5.1l-6-5c-1.9 1.4-4.4 2.1-6.9 2.1-5.3 0-9.7-3.6-11.3-8.5l-6.6 5.1C9.5 39.1 16.2 43.5 24 43.5z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.4-2.4 4.4-4.5 5.8l6 5C40.5 35.5 43.5 30.3 43.5 24c0-1.2-.1-2.4-.4-3.5z"/>
          </svg>
          Continue with Google
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="flex-1 h-px" style={{ backgroundColor: cardBorder }} />
          <span style={{ color: textSub }} className="text-xs">OR</span>
          <div className="flex-1 h-px" style={{ backgroundColor: cardBorder }} />
        </div>

        <form onSubmit={handleSubmit}>
          <label className="block text-sm font-semibold mb-1" style={{ color: textMain }}>Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border p-3 text-sm mb-4 focus:outline-none"
            style={{ backgroundColor: inputBg, borderColor: cardBorder, color: textMain }}
            placeholder="you@example.com"
          />

          <label className="block text-sm font-semibold mb-1" style={{ color: textMain }}>Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border p-3 text-sm mb-4 focus:outline-none"
            style={{ backgroundColor: inputBg, borderColor: cardBorder, color: textMain }}
            placeholder="••••••••"
          />

          {error && <p className="text-sm mb-4" style={{ color: '#E08B8B' }}>{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full font-bold py-3 rounded-xl transition hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
          >
            {loading ? 'Please wait...' : isSignup ? 'Sign Up' : 'Log In'}
          </button>
        </form>

        <p className="text-center text-sm mt-6" style={{ color: textSub }}>
          {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            onClick={() => setIsSignup(!isSignup)}
            className="font-semibold"
            style={{ color: '#0EA5E9' }}
          >
            {isSignup ? 'Log In' : 'Sign Up'}
          </button>
        </p>
      </div>
    </div>
  )
}