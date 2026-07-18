import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { getUserId } from '../userId'
export default function Upload() {
  const { isDark } = useTheme()
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

 const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'
  const cardBg = isDark ? '#1E293B' : '#FFFFFF'
  const cardBorder = isDark ? '#334155' : '#BAE6FD'
  const boxBg = isDark ? '#1E293B' : '#FFFFFF'

  const handleFileChange = (e) => {
    const selected = e.target.files[0]
    if (selected && selected.type === 'application/pdf') {
      setFile(selected)
      setError('')
    } else {
      setError('Please upload a PDF file only.')
    }
  }

  const handleUpload = async () => {
    if (!file) return setError('Please select a file first.')
    setLoading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('http://127.0.0.1:8000/upload-resume', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      localStorage.setItem('resumeText', data.resume_text)

      // Save to Firebase
      await fetch('http://127.0.0.1:8000/save-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: getUserId(), resume_text: data.resume_text }),
      })

      navigate('/dashboard')
    } catch (err) {
      setError('Something went wrong. Make sure the backend is running.')
    }
    setLoading(false)
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-16 animate-fade-in-up">
      <h1 className="text-4xl font-bold mb-2 text-center animate-fade-in" style={{ color: textMain }}>
        📄 Upload Your Resume
      </h1>
      <p className="text-center mb-10" style={{ color: textSub }}>
        Upload your PDF resume and our AI will analyze it instantly.
      </p>

      <div
        className="border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer hover-lift animate-fade-in-up delay-200"
        style={{ borderColor: '#0EA5E9', backgroundColor: boxBg }}
        onClick={() => document.getElementById('fileInput').click()}
      >
        <div className="text-5xl mb-4">📂</div>
        {file ? (
          <p className="font-semibold" style={{ color: '#5FBB8A' }}>{file.name}</p>
        ) : (
          <>
            <p className="font-semibold text-lg" style={{ color: textMain }}>Click to select your resume</p>
            <p className="text-sm mt-1" style={{ color: textSub }}>PDF files only</p>
          </>
        )}
        <input
          id="fileInput"
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {error && <p className="text-center mt-4" style={{ color: '#E08B8B' }}>{error}</p>}

      <button
        onClick={handleUpload}
        disabled={!file || loading}
        className="w-full mt-6 font-bold py-4 rounded-xl text-lg btn-glow disabled:opacity-50 animate-fade-in-up delay-300"
        style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
      >
        {loading ? 'Analyzing your resume...' : 'Analyze My Resume →'}
      </button>
    </div>
  )
}