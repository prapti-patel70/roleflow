import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_URL } from '../api'
import { getUserId } from '../userId'
import { IconUpload, IconArrow } from '../components/icons'
import PageHero from '../components/PageHero'

const PERKS = [
  { t: 'PDF resume', d: 'Drop it or browse' },
  { t: 'Read in full', d: 'Every line, every skill' },
  { t: 'About a minute', d: 'Then matches and autopsy' },
]

const READS = [
  ['Skills', 0.9],
  ['Experience', 0.75],
  ['Education', 0.6],
]

export default function Upload() {
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const inputRef = useRef(null)
  const navigate = useNavigate()

  const pickFile = (selected) => {
    if (selected && selected.type === 'application/pdf') {
      setFile(selected)
      setError('')
    } else {
      setError('That’s not a PDF. Upload a PDF resume.')
    }
  }

  const handleFileChange = (e) => pickFile(e.target.files[0])

  const handleDrop = (e) => {
    e.preventDefault()
    setOver(false)
    if (loading) return
    pickFile(e.dataTransfer.files[0])
  }

  const handleUpload = async () => {
    if (!file) return setError('Select your resume first.')
    setLoading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch(`${API_URL}/upload-resume`, {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      localStorage.setItem('resumeText', data.resume_text)

      // Save to Firebase
      await fetch(`${API_URL}/save-resume`, {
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

  const onMain = () => (file ? handleUpload() : inputRef.current?.click())

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <PageHero
        eyebrow="Upload resume"
        title={<>Your next role starts with a <span className="hl">stronger resume.</span></>}
        sub="Drop your PDF and Roleflow reads it in full — line by line, skill by skill. Everything after this is built around what it finds."
        perks={PERKS}
        side="FROM RESUME TO READY"
        actions={
          <>
            <button onClick={onMain} disabled={loading} className="btn btn-primary btn-cta">
              {loading ? 'Reading your resume…' : file ? 'Upload resume' : 'Choose your resume'}
              <span className="btn-cta__arrow" aria-hidden="true">
                <IconArrow />
                <IconArrow />
              </span>
            </button>
            {file && !loading && (
              <button onClick={() => inputRef.current?.click()} className="btn btn-ghost">Change file</button>
            )}
          </>
        }
      >
        <div className="up-visual">
          <div className="up-back" aria-hidden="true" />

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true) }}
            onDragLeave={() => setOver(false)}
            onDrop={handleDrop}
            disabled={loading}
            aria-label="Select your resume PDF"
            className={`drop-sheet ${over ? 'drop-sheet--over' : ''} ${file ? 'drop-sheet--has' : ''}`}
          >
            {loading && <span className="scan-line" aria-hidden="true" />}
            <span className="drop-badge" style={file ? { color: 'var(--sage)', borderColor: 'var(--sage)' } : undefined}>
              <IconUpload />
            </span>
            <span className="drop-title block" style={{ marginTop: '0.9rem' }}>
              {file ? (loading ? 'Reading your resume…' : 'Ready to read') : <>Drag &amp; drop your resume<br />or browse files</>}
            </span>
            <span className="drop-sub block" style={{ marginTop: '0.4rem' }}>PDF only</span>
            {file && (
              <span className="drop-row">
                <span className="drop-file">{file.name}</span>
                <span className="drop-status">{loading ? 'Reading' : 'Ready'}</span>
              </span>
            )}
          </button>

          <div className="glass up-card">
            <b>What Roleflow reads</b>
            {READS.map(([name, v]) => (
              <div key={name} className="up-row">
                <span>
                  <em style={{ fontStyle: 'normal' }}>{name}</em>
                  <em style={{ fontStyle: 'normal' }}>{loading ? 'Reading' : file ? 'Ready' : 'Waiting'}</em>
                </span>
                <div className="up-bar">
                  <i style={{ width: loading ? `${v * 100}%` : file ? '30%' : '8%' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </PageHero>

      <input ref={inputRef} id="fileInput" type="file" accept=".pdf" className="hidden" onChange={handleFileChange} />
      {error && <p className="t-body" role="alert" style={{ color: 'var(--clay)', marginTop: '1.25rem' }}>{error}</p>}
    </div>
  )
}