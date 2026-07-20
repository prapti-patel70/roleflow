import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ThemeProvider, useTheme } from './context/ThemeContext'
import { AuthProvider } from './context/AuthContext'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Home from './pages/Home'
import Upload from './pages/Upload'
import Dashboard from './pages/Dashboard'
import JobMatches from './pages/JobMatches'
import InterviewPractice from './pages/InterviewPractice'
import RejectionAutopsy from './pages/RejectionAutopsy'
import DreamJob from './pages/DreamJob'
import Login from './pages/Login'
import Profile from './pages/Profile'
import { Toaster } from 'react-hot-toast'

function AppContent() {
  const { isDark } = useTheme()

  
return (
    <>
      <Toaster position="top-right" toastOptions={{ style: { background: isDark ? '#1E293B' : '#FFFFFF', color: isDark ? '#F1F5F9' : '#0F172A', border: `1px solid ${isDark ? '#334155' : '#BAE6FD'}`, borderRadius: '12px' } }} />
      <div
      className="min-h-screen transition-colors duration-300"
      style={{
        backgroundColor: isDark ? '#0C1929' : '#F0F9FF',
        color: isDark ? '#F1F5F9' : '#0F172A',
      }}
    >
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/upload" element={<Upload />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/jobs" element={<JobMatches />} />
        <Route path="/interview" element={<InterviewPractice />} />
        <Route path="/rejection" element={<RejectionAutopsy />} />
        <Route path="/dreamjob" element={<DreamJob />} />
      </Routes>
      
<Footer />
      </div>
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <AppContent />
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App