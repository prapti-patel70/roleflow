import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { getUserId } from '../userId'

export default function Profile() {
  const { isDark, toggle } = useTheme()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'
  const cardBg = isDark ? '#1E293B' : '#FFFFFF'
  const cardBorder = isDark ? '#334155' : '#BAE6FD'
  const innerBg = isDark ? '#0C1929' : '#F0F9FF'

  // If not logged in
  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-20 text-center animate-fade-in-up">
        <div className="text-6xl mb-4">🔐</div>
        <h1 className="text-3xl font-bold mb-3" style={{ color: textMain }}>
          Please log in first
        </h1>
        <p className="mb-6" style={{ color: textSub }}>
          You need to be logged in to view your profile.
        </p>
        <button
          onClick={() => navigate('/login')}
          className="font-bold py-3 px-8 rounded-xl transition hover:opacity-90"
          style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
        >
          Log In
        </button>
      </div>
    )
  }

  // Stats from local storage
  const savedJobs = JSON.parse(localStorage.getItem('savedJobs') || '[]')
  const hasResume = !!localStorage.getItem('resumeText')
  const userId = getUserId()

  const handleLogout = async () => {
    await logout()
    toast.success('Logged out successfully')
    navigate('/')
  }

  const handleClearData = () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      toast('Click again to confirm', { icon: '⚠️' })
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

  return (
    <div className="max-w-3xl mx-auto px-6 py-12 animate-fade-in-up">

      {/* Profile Header Card */}
      <div
        className="rounded-2xl border p-8 mb-6 text-center"
        style={{
          background: isDark
            ? 'linear-gradient(135deg, #1E293B 0%, #0C1929 100%)'
            : 'linear-gradient(135deg, #F0F9FF 0%, #E0F2FE 100%)',
          borderColor: cardBorder,
        }}
      >
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt="Profile"
            className="w-24 h-24 rounded-full mx-auto mb-4 border-4"
            style={{ borderColor: '#0EA5E9' }}
          />
        ) : (
          <div
            className="w-24 h-24 rounded-full mx-auto mb-4 flex items-center justify-center text-4xl font-bold text-white"
            style={{ backgroundColor: '#0EA5E9' }}
          >
            {displayName.charAt(0).toUpperCase()}
          </div>
        )}
        <h1 className="text-2xl font-bold mb-1" style={{ color: textMain }}>
          {displayName}
        </h1>
        <p className="text-sm" style={{ color: textSub }}>{user.email}</p>
        <p className="text-xs mt-2" style={{ color: textSub }}>
          Member since {memberSince}
        </p>
      </div>

      {/* Activity Stats */}
      <div
        className="rounded-xl border p-6 mb-6"
        style={{ backgroundColor: cardBg, borderColor: cardBorder }}
      >
        <h2 className="text-lg font-bold mb-4" style={{ color: textMain }}>📊 Your Activity</h2>
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-3xl font-bold mb-1" style={{ color: '#0EA5E9' }}>
              {hasResume ? '1' : '0'}
            </div>
            <div className="text-xs" style={{ color: textSub }}>Resume</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold mb-1" style={{ color: '#10B981' }}>
              {savedJobs.length}
            </div>
            <div className="text-xs" style={{ color: textSub }}>Saved Jobs</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold mb-1" style={{ color: '#F59E0B' }}>
              4
            </div>
            <div className="text-xs" style={{ color: textSub }}>AI Features</div>
          </div>
        </div>
      </div>

      {/* Account Info */}
      <div
        className="rounded-xl border p-6 mb-6"
        style={{ backgroundColor: cardBg, borderColor: cardBorder }}
      >
        <h2 className="text-lg font-bold mb-4" style={{ color: textMain }}>👤 Account Info</h2>
        <div className="space-y-3">
          <div className="flex justify-between items-center py-3 border-b" style={{ borderColor: cardBorder }}>
            <span className="text-sm font-semibold" style={{ color: textSub }}>Display Name</span>
            <span className="text-sm" style={{ color: textMain }}>{displayName}</span>
          </div>
          <div className="flex justify-between items-center py-3 border-b" style={{ borderColor: cardBorder }}>
            <span className="text-sm font-semibold" style={{ color: textSub }}>Email</span>
            <span className="text-sm" style={{ color: textMain }}>{user.email}</span>
          </div>
          <div className="flex justify-between items-center py-3 border-b" style={{ borderColor: cardBorder }}>
            <span className="text-sm font-semibold" style={{ color: textSub }}>Sign-in Method</span>
            <span className="text-sm" style={{ color: textMain }}>
              {user.providerData[0]?.providerId === 'google.com' ? '🅶 Google' : '📧 Email'}
            </span>
          </div>
          <div className="flex justify-between items-center py-3">
            <span className="text-sm font-semibold" style={{ color: textSub }}>User ID</span>
            <span className="text-xs font-mono" style={{ color: textMain }}>
              {userId.slice(0, 20)}...
            </span>
          </div>
        </div>
      </div>

      {/* Preferences */}
      <div
        className="rounded-xl border p-6 mb-6"
        style={{ backgroundColor: cardBg, borderColor: cardBorder }}
      >
        <h2 className="text-lg font-bold mb-4" style={{ color: textMain }}>⚙️ Preferences</h2>
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm font-semibold" style={{ color: textMain }}>Appearance</p>
            <p className="text-xs" style={{ color: textSub }}>Choose your preferred theme</p>
          </div>
          <button
            onClick={toggle}
            className="px-5 py-2 rounded-full font-semibold text-sm transition hover:opacity-90"
            style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
          >
            {isDark ? '☀️ Light Mode' : '🌙 Dark Mode'}
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div
        className="rounded-xl border p-6 mb-6"
        style={{ backgroundColor: cardBg, borderColor: cardBorder }}
      >
        <h2 className="text-lg font-bold mb-4" style={{ color: textMain }}>🚀 Quick Actions</h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="py-3 rounded-lg text-sm font-semibold transition hover:opacity-80"
            style={{ backgroundColor: innerBg, color: textMain, border: `1px solid ${cardBorder}` }}
          >
            📊 Dashboard
          </button>
          <button
            onClick={() => navigate('/upload')}
            className="py-3 rounded-lg text-sm font-semibold transition hover:opacity-80"
            style={{ backgroundColor: innerBg, color: textMain, border: `1px solid ${cardBorder}` }}
          >
            📄 Upload Resume
          </button>
          <button
            onClick={() => navigate('/jobs')}
            className="py-3 rounded-lg text-sm font-semibold transition hover:opacity-80"
            style={{ backgroundColor: innerBg, color: textMain, border: `1px solid ${cardBorder}` }}
          >
            💼 Job Matches
          </button>
          <button
            onClick={() => navigate('/interview')}
            className="py-3 rounded-lg text-sm font-semibold transition hover:opacity-80"
            style={{ backgroundColor: innerBg, color: textMain, border: `1px solid ${cardBorder}` }}
          >
            🎤 Practice
          </button>
        </div>
      </div>

      {/* Danger Zone */}
      <div
        className="rounded-xl border p-6"
        style={{ backgroundColor: cardBg, borderColor: '#EF4444' }}
      >
        <h2 className="text-lg font-bold mb-4" style={{ color: '#EF4444' }}>⚠️ Danger Zone</h2>
        <div className="space-y-3">
          <button
            onClick={handleClearData}
            className="w-full py-3 rounded-lg text-sm font-bold transition hover:opacity-90"
            style={{
              backgroundColor: confirmDelete ? '#EF4444' : innerBg,
              color: confirmDelete ? '#FFFFFF' : '#EF4444',
              border: `1px solid #EF4444`,
            }}
          >
            {confirmDelete ? '⚠️ Click again to confirm' : '🗑️ Clear All Local Data'}
          </button>
          <button
            onClick={handleLogout}
            className="w-full py-3 rounded-lg text-sm font-bold transition hover:opacity-90"
            style={{ backgroundColor: '#EF4444', color: '#FFFFFF' }}
          >
            🚪 Log Out
          </button>
        </div>
      </div>

    </div>
  )
}