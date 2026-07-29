import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getUserId } from '../userId'

const UploadIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
  </svg>
)

export default function Upload() {
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleFileChange = (e) => {
    const selected = e.target.files[0]
    if (selected && selected.type === 'application/pdf') {
      setFile(selected)
      setError('')
    } else {
      setError('That’s not a PDF. Upload a PDF resume.')
    }
  }

  const handleUpload = async () => {
    if (!file) return setError('Select your resume first.')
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
    } catch {
      setError('Couldn’t reach the server. Make sure the backend is running, then try again.')
    }
    setLoading(false)
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-16">

      <header>
        <p className="t-mono" style={{ color: 'var(--muted)' }}>Start here</p>
        <h1 className="t-hero" style={{ marginTop: '0.5rem', fontSize: 'clamp(2rem, 1.4rem + 3vw, 3.25rem)' }}>Upload your resume</h1>
        <p className="t-body" style={{ color: 'var(--muted)', marginTop: '1rem', maxWidth: '48ch' }}>
          Upload your PDF and Roleflow reads it in full. Everything after this — matches, autopsy,
          roadmap — is built around what it finds.
        </p>
      </header>

      <button
        type="button"
        onClick={() => document.getElementById('fileInput').click()}
        className="w-full rounded-2xl transition-colors [background:var(--surface)] hover:[background:var(--surface-2)]"
        style={{ marginTop: '2rem', border: '2px dashed var(--line)', padding: 'clamp(2rem, 8vw, 3rem)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}
      >
        <span style={{ color: file ? 'var(--sage)' : 'var(--muted)' }}><UploadIcon /></span>
        {file ? (
          <span className="t-body" style={{ color: 'var(--sage)', fontWeight: 600, wordBreak: 'break-word' }}>{file.name}</span>
        ) : (
          <>
            <span className="t-body" style={{ color: 'var(--ink)', fontWeight: 600 }}>Click to select your resume</span>
            <span className="t-mono" style={{ color: 'var(--muted)' }}>PDF only</span>
          </>
        )}
      </button>
      <input id="fileInput" type="file" accept=".pdf" className="hidden" onChange={handleFileChange} />

      {error && <p className="t-body" role="alert" style={{ color: 'var(--clay)', marginTop: '1rem' }}>{error}</p>}

      <button
        onClick={handleUpload}
        disabled={!file || loading}
        className="btn btn-primary w-full sm:w-auto"
        style={{ marginTop: '1.5rem' }}
      >
        {loading ? 'Reading your resume…' : 'Upload resume'}
      </button>
    </div>
  )
}
