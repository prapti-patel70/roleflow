import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ThemeProvider } from './context/ThemeContext'
import { useTheme } from './context/theme-context'
import { AuthProvider } from './context/AuthContext'
import Navbar from './components/Navbar'
import Seo from './components/Seo'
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
import InfoPage from './pages/InfoPage'
import { Toaster } from 'react-hot-toast'

function AppContent() {
  const { isDark } = useTheme()

  
return (
    <>
      <Toaster position="top-right" toastOptions={{ style: { background: isDark ? '#232019' : '#FCF9F3', color: isDark ? '#EFE9DE' : '#23211C', border: `1px solid ${isDark ? '#35302A' : '#E4DDD0'}`, borderRadius: '12px' } }} />
      <div
      className="min-h-screen transition-colors duration-300"
      style={{
        backgroundColor: 'var(--paper)',
        color: 'var(--ink)',
      }}
    >
      <Seo />
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/about" element={<InfoPage />} />
        <Route path="/contact" element={<InfoPage />} />
        <Route path="/privacy" element={<InfoPage />} />
        <Route path="/terms" element={<InfoPage />} />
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