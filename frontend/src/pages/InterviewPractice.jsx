import { useState } from 'react'
import toast from 'react-hot-toast'

const QUESTION_BANK = {
  general: {
    label: 'General',
    questions: [
      "Tell me about yourself and your background.",
      "What are your career goals for the next 5 years?",
      "Why should we hire you over other candidates?",
      "What motivates you in your work?",
      "Describe your ideal work environment.",
    ],
  },
  behavioral: {
    label: 'Behavioral',
    questions: [
      "Describe a challenging situation you faced and how you handled it.",
      "Tell me about a time you failed and what you learned.",
      "Describe a time you worked in a team and your role in it.",
      "How do you handle pressure and tight deadlines?",
      "Give an example of when you resolved a conflict at work.",
      "Tell me about a time you had to learn something quickly.",
    ],
  },
  technical: {
    label: 'Technical',
    questions: [
      "Walk me through a technical project you're proud of.",
      "How do you approach debugging a complex problem?",
      "Describe your process for learning a new technology.",
      "What technical skills would you like to improve?",
      "How do you stay updated with new technologies?",
    ],
  },
  leadership: {
    label: 'Leadership',
    questions: [
      "Describe a time you led a team through a difficult project.",
      "How do you motivate team members who are underperforming?",
      "Tell me about a decision you made that others disagreed with.",
      "How do you give constructive feedback?",
      "Describe your leadership style with an example.",
    ],
  },
}

const Mic = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M6 11a6 6 0 0 0 12 0M12 17v4" />
  </svg>
)
const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" />
  </svg>
)

const scoreCol = (s) => (s >= 8 ? 'var(--sage)' : s >= 6 ? 'var(--ember-ink)' : 'var(--clay)')

export default function InterviewPractice() {
  const [category, setCategory] = useState('general')
  const [currentQ, setCurrentQ] = useState(0)
  const [transcript, setTranscript] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(false)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')
  const [scores, setScores] = useState({})     // { "general-0": 8, "behavioral-2": 6, ... }
  const [attempts, setAttempts] = useState({}) // { "general-0": 3, ... }

  const questions = QUESTION_BANK[category].questions
  const questionKey = `${category}-${currentQ}`
  const bestScore = scores[questionKey]
  const attemptCount = attempts[questionKey] || 0

  const changeCategory = (newCat) => {
    setCategory(newCat)
    setCurrentQ(0)
    setTranscript('')
    setFeedback(null)
    setError('')
  }

  const startRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      toast.error('Voice recognition needs Chrome. Open this in Chrome to record.')
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onstart = () => {
      setRecording(true)
      toast('Recording — speak now')
    }
    recognition.onend = () => setRecording(false)
    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript
      setTranscript(text)
      toast.success('Got your answer')
    }
    recognition.onerror = () => {
      setRecording(false)
      toast.error('Couldn’t capture your voice. Try again.')
    }
    recognition.start()
  }

  const handleGetFeedback = async () => {
    if (!transcript.trim()) return setError('Record your answer first.')
    const loadingToast = toast.loading('Analyzing your answer…')
    setLoading(true)
    setError('')
    setFeedback(null)
    try {
      const res = await fetch('http://127.0.0.1:8000/interview-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: questions[currentQ], answer: transcript }),
      })
      const data = await res.json()
      setFeedback(data)

      // Track attempt + best score
      const newAttempts = { ...attempts, [questionKey]: attemptCount + 1 }
      setAttempts(newAttempts)

      if (data.score) {
        const currentBest = scores[questionKey] || 0
        if (data.score > currentBest) {
          setScores({ ...scores, [questionKey]: data.score })
          if (attemptCount > 0) toast.success(`New best score — ${data.score}/10`)
          else toast.success('Feedback ready', { id: loadingToast })
        } else {
          toast.success(`Feedback ready — best ${currentBest}/10`, { id: loadingToast })
        }
      } else {
        toast.success('Feedback ready', { id: loadingToast })
      }
    } catch {
      setError('Couldn’t reach the server. Make sure the backend is running, then try again.')
      toast.error('Couldn’t reach the server — is the backend running?', { id: loadingToast })
    }
    setLoading(false)
  }

  const retryQuestion = () => {
    setTranscript('')
    setFeedback(null)
    setError('')
    toast('Try again — beat your best score')
  }

  const nextQuestion = () => {
    setCurrentQ((prev) => (prev + 1) % questions.length)
    setTranscript('')
    setFeedback(null)
    setError('')
  }

  const prevQuestion = () => {
    setCurrentQ((prev) => (prev - 1 + questions.length) % questions.length)
    setTranscript('')
    setFeedback(null)
    setError('')
  }

  const totalAnswered = Object.keys(scores).length
  const totalQuestions = Object.values(QUESTION_BANK).reduce((sum, cat) => sum + cat.questions.length, 0)

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16">

      <header>
        <p className="t-mono" style={{ color: 'var(--muted)' }}>Heard, then scored</p>
        <h1 className="t-hero" style={{ marginTop: '0.5rem', fontSize: 'clamp(2rem, 1.4rem + 3vw, 3.25rem)' }}>Interview practice</h1>
        <p className="t-body" style={{ color: 'var(--muted)', marginTop: '1rem', maxWidth: '54ch' }}>
          Answer out loud, get feedback on what you actually said, and retry any question to beat your best score.
        </p>
      </header>

      {/* Overall progress */}
      <div className="card" style={{ padding: '1rem 1.25rem', marginTop: '1.5rem' }}>
        <div className="flex items-center justify-between gap-3">
          <p className="t-body" style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Overall progress</p>
          <p className="t-mono nums" style={{ color: 'var(--muted)' }}>{totalAnswered}/{totalQuestions}</p>
        </div>
        <div className="rounded-full" style={{ height: 6, background: 'var(--surface-2)', marginTop: '0.6rem', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${totalQuestions ? (totalAnswered / totalQuestions) * 100 : 0}%`, background: 'var(--sage)' }} />
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2" style={{ marginTop: '1.5rem' }}>
        {Object.entries(QUESTION_BANK).map(([key, cat]) => {
          const active = category === key
          return (
            <button
              key={key}
              onClick={() => changeCategory(key)}
              className="rounded-full"
              style={{ minHeight: 44, padding: '0 1rem', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', background: active ? 'var(--surface-2)' : 'transparent', color: active ? 'var(--ink)' : 'var(--muted)', border: `1px solid ${active ? 'var(--anchor)' : 'var(--line)'}` }}
            >
              {cat.label}
            </button>
          )
        })}
      </div>

      {/* Question progress segments */}
      <div className="flex gap-2" style={{ marginTop: '1.5rem' }}>
        {questions.map((_, i) => {
          const isCurrent = i === currentQ
          const isScored = !!scores[`${category}-${i}`]
          return (
            <button
              key={i}
              onClick={() => { setCurrentQ(i); setTranscript(''); setFeedback(null) }}
              aria-label={`Go to question ${i + 1}`}
              className="flex-1 flex items-center"
              style={{ minHeight: 36, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
            >
              <span className="w-full rounded-full" style={{ height: 4, background: isCurrent ? 'var(--anchor)' : isScored ? 'var(--sage)' : 'var(--line)' }} />
            </button>
          )
        })}
      </div>

      {/* Question card */}
      <div className="card" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.25rem' }}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="tag tag--muted nums">Question {currentQ + 1} / {questions.length}</span>
          {bestScore && <span className="tag nums" style={{ color: 'var(--sage)', borderColor: 'var(--sage)' }}>Best {bestScore}/10</span>}
        </div>
        <h2 className="t-h3" style={{ marginTop: '1rem' }}>{questions[currentQ]}</h2>
        {attemptCount > 0 && (
          <p className="t-body" style={{ color: 'var(--muted)', fontSize: '0.8rem', marginTop: '0.5rem' }}>Attempts: <span className="nums">{attemptCount}</span></p>
        )}
      </div>

      {/* Answer card */}
      <div className="card" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.5rem' }}>
        <h3 className="t-mono" style={{ color: 'var(--muted)' }}>Your answer</h3>
        <button
          onClick={startRecording}
          disabled={recording}
          className="btn w-full"
          style={{ marginTop: '0.85rem', background: recording ? 'var(--clay)' : 'var(--ember)', color: '#fff' }}
        >
          {recording ? (
            <><span className="animate-pulse" aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 999, background: '#fff' }} /> Recording — speak now</>
          ) : (
            <><Mic /> Start speaking</>
          )}
        </button>

        {transcript && (
          <div className="rounded-xl" style={{ background: 'var(--surface-2)', padding: '0.85rem', marginTop: '0.85rem' }}>
            <p className="t-mono" style={{ color: 'var(--muted)' }}>Your answer</p>
            <p className="t-body" style={{ color: 'var(--ink)', marginTop: '0.35rem', fontSize: '0.92rem' }}>{transcript}</p>
          </div>
        )}

        {error && <p className="t-body" role="alert" style={{ color: 'var(--clay)', marginTop: '0.6rem', fontSize: '0.9rem' }}>{error}</p>}
      </div>

      {/* Get feedback */}
      {transcript && !feedback && (
        <button onClick={handleGetFeedback} disabled={loading} className="btn btn-primary w-full" style={{ marginTop: '1.25rem' }}>
          {loading ? 'Analyzing your answer…' : 'Get feedback'}
        </button>
      )}

      {/* Feedback */}
      {feedback && (
        <section className="card rise" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.5rem' }} aria-live="polite">
          <div className="flex items-center gap-3 flex-wrap" style={{ marginBottom: '1rem' }}>
            <span className="tag tag--seen"><Check /> Heard</span>
            <h3 className="t-h3">Feedback</h3>
          </div>

          {feedback.score && (
            <div className="flex items-center gap-4" style={{ marginBottom: '1.25rem' }}>
              <div className="nums" style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '2.75rem', lineHeight: 1, color: scoreCol(feedback.score) }}>
                {feedback.score}<span style={{ fontSize: '1.1rem', color: 'var(--muted)' }}>/10</span>
              </div>
              <div className="flex-1">
                <p className="t-body" style={{ color: 'var(--ink)', fontWeight: 600 }}>{feedback.overall}</p>
                {bestScore && feedback.score < bestScore && (
                  <p className="t-body" style={{ color: 'var(--muted)', fontSize: '0.8rem', marginTop: '0.25rem' }}>Your best: {bestScore}/10 — try again to beat it.</p>
                )}
              </div>
            </div>
          )}

          {feedback.strengths && (
            <div style={{ marginBottom: '1.25rem' }}>
              <p className="t-mono" style={{ color: 'var(--sage)' }}>Strengths</p>
              <div className="flex flex-col gap-1" style={{ marginTop: '0.5rem' }}>
                {feedback.strengths.map((s, i) => (
                  <div key={i} className="flex gap-2 rounded-lg" style={{ background: 'var(--surface-2)', padding: '0.5rem 0.7rem' }}>
                    <span style={{ color: 'var(--sage)', fontWeight: 700 }}>+</span>
                    <p className="t-body" style={{ color: 'var(--ink)', fontSize: '0.9rem' }}>{s}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {feedback.improvements && (
            <div style={{ marginBottom: '1.25rem' }}>
              <p className="t-mono" style={{ color: 'var(--ember-ink)' }}>Improvements</p>
              <div className="flex flex-col gap-1" style={{ marginTop: '0.5rem' }}>
                {feedback.improvements.map((imp, i) => (
                  <div key={i} className="flex gap-2 rounded-lg" style={{ background: 'var(--surface-2)', padding: '0.5rem 0.7rem' }}>
                    <span style={{ color: 'var(--ember-ink)', fontWeight: 700 }}>→</span>
                    <p className="t-body" style={{ color: 'var(--ink)', fontSize: '0.9rem' }}>{imp}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {feedback.better_answer && (
            <div className="rounded-xl" style={{ padding: '0.85rem', border: '1px solid var(--anchor)', background: 'color-mix(in srgb, var(--anchor) 8%, var(--surface))' }}>
              <p className="t-mono" style={{ color: 'var(--anchor)' }}>Suggested better answer</p>
              <p className="t-body" style={{ color: 'var(--ink)', marginTop: '0.35rem', fontSize: '0.9rem' }}>{feedback.better_answer}</p>
            </div>
          )}
        </section>
      )}

      {/* Actions */}
      {feedback && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" style={{ marginTop: '1.25rem' }}>
          <button onClick={retryQuestion} className="btn btn-ghost">Retry</button>
          <button onClick={prevQuestion} className="btn btn-ghost">Previous</button>
          <button onClick={nextQuestion} className="btn btn-primary">Next</button>
        </div>
      )}
    </div>
  )
}
