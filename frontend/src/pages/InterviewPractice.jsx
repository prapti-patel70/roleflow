import { useState } from 'react'
import toast from 'react-hot-toast'
import { API_URL } from '../api'
import { IconArrow, IconCheck, IconMic } from '../components/icons'
import PageHero from '../components/PageHero'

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

const PERKS = [
  { t: '21 real questions', d: 'General to leadership' },
  { t: 'Instant feedback', d: 'On what you actually said' },
  { t: 'Retry to improve', d: 'Beat your best score' },
]

// Fixed bar heights for the waveform (no randomness, so it never jumps on re-render)
const BARS = [30, 55, 40, 75, 50, 90, 60, 35, 80, 45, 100, 65, 40, 85, 55, 30, 70, 95, 50, 40, 78, 60, 35, 88, 52, 66, 42, 92, 58, 36, 72, 48]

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
    if (!transcript.trim()) return setError('Record or type your answer first.')
    const loadingToast = toast.loading('Analyzing your answer…')
    setLoading(true)
    setError('')
    setFeedback(null)
    try {
      const res = await fetch(`${API_URL}/interview-feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: questions[currentQ], answer: transcript, resume_text: localStorage.getItem('resumeText') || '' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Request failed")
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
    } catch (err) {
      const message = err instanceof Error && err.message && err.message !== "Failed to fetch" ? err.message : 'Couldn’t reach the server. Make sure the backend is running, then try again.'
      setError(message)
      toast.error(message, { id: loadingToast })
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
  const progressPct = totalQuestions ? (totalAnswered / totalQuestions) * 100 : 0

  const goPractice = () => document.getElementById('practice')?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">

      <PageHero
        eyebrow="Interview prep"
        title={<>Walk in <span className="hl">ready.</span> Not rehearsed.</>}
        sub="Answer real interview questions out loud and get honest feedback on what you actually said. Retry any question until you beat your best score."
        perks={PERKS}
        side="PRACTICE TODAY · CONFIDENT TOMORROW"
        actions={
          <>
            <button onClick={goPractice} className="btn btn-primary btn-cta">
              Start practising
              <span className="btn-cta__arrow" aria-hidden="true"><IconArrow /><IconArrow /></span>
            </button>
            <button onClick={goPractice} className="btn btn-ghost">Browse questions</button>
          </>
        }
      >
        {/* Live mock-interview card: real question, real scores */}
        <div className="iv-visual">
          <div className="glass iv-card">
            <div className="iv-top">
              <div className="iv-who">
                <span className="iv-av" aria-hidden="true">RF</span>
                <span className="min-w-0">
                  <b>Mock interview</b>
                  <small>{QUESTION_BANK[category].label} · Question {currentQ + 1} of {questions.length}</small>
                </span>
              </div>
              <span className={`iv-live ${recording ? 'iv-live--on' : ''}`}><i />{recording ? 'Recording' : 'Ready'}</span>
            </div>

            <div className={`iv-wave ${recording ? 'iv-wave--on' : ''}`} aria-hidden="true">
              {BARS.map((h, i) => <span key={i} className="iv-bar" style={{ '--h': h, '--i': i }} />)}
            </div>

            <div className="iv-q">
              <span className="t-mono">Interviewer</span>
              {questions[currentQ]}
            </div>

            <div className="iv-meter">
              <div><span>Best score</span><span className="nums">{bestScore ? `${bestScore}/10` : '—'}</span></div>
              <div className="up-bar"><i style={{ width: `${(bestScore || 0) * 10}%` }} /></div>
              <div><span>Attempts</span><span className="nums">{attemptCount}</span></div>
              <div><span>Questions scored</span><span className="nums">{totalAnswered}/{totalQuestions}</span></div>
              <div className="up-bar"><i style={{ width: `${progressPct}%` }} /></div>
            </div>
          </div>
          <div className="glass rf-chip"><span className="rf-dot" /> Heard, then scored</div>
        </div>
      </PageHero>

      {/* ---------------- Practice area ---------------- */}
      <div id="practice" className="max-w-3xl mx-auto" style={{ marginTop: 'clamp(2.5rem, 6vw, 4rem)', scrollMarginTop: '6.5rem' }}>

        {/* Category tabs */}
        <div className="flex flex-wrap gap-2">
          {Object.entries(QUESTION_BANK).map(([key, cat]) => {
            const active = category === key
            return (
              <button
                key={key}
                onClick={() => changeCategory(key)}
                aria-pressed={active}
                className={`glass iv-tab ${active ? 'iv-tab--on' : ''}`}
              >
                {cat.label}
              </button>
            )
          })}
        </div>

        {/* Question progress segments */}
        <div className="flex gap-2" style={{ marginTop: '1.25rem' }}>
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
                <span className="iv-seg" style={{ background: isCurrent ? 'var(--ember)' : isScored ? 'var(--sage)' : 'var(--line)', boxShadow: isCurrent ? '0 0 10px var(--ember)' : 'none' }} />
              </button>
            )
          })}
        </div>

        {/* Question card */}
        <div className="glass" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1rem', borderRadius: 18 }}>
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
        <div className="glass" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.25rem', borderRadius: 18 }}>
          <h3 className="t-mono" style={{ color: 'var(--muted)' }}>Your answer</h3>
          <button
            onClick={startRecording}
            disabled={recording}
            className={`btn w-full ${recording ? 'iv-mic--on' : ''}`}
            style={{ marginTop: '0.85rem', background: recording ? 'var(--clay)' : 'var(--ember)', color: '#fff' }}
          >
            {recording ? (
              <><span className="animate-pulse" aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 999, background: '#fff' }} /> Recording — speak now</>
            ) : (
              <><IconMic /> Start speaking</>
            )}
          </button>

          <label htmlFor="typed-answer" className="t-mono" style={{ color: 'var(--muted)', display: 'block', marginTop: '0.85rem' }}>
            Or type your answer
          </label>
          <textarea
            id="typed-answer"
            className="field"
            style={{ minHeight: '7rem', resize: 'vertical', marginTop: '0.4rem' }}
            placeholder="Type your answer if you cannot use the microphone."
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />

          {transcript && (
            <div className="rounded-xl" style={{ background: 'color-mix(in srgb, var(--ink) 6%, transparent)', border: '1px solid var(--glass-line)', padding: '0.85rem', marginTop: '0.85rem' }}>
              <p className="t-mono" style={{ color: 'var(--muted)' }}>Your answer</p>
              <p className="t-body" style={{ color: 'var(--ink)', marginTop: '0.35rem', fontSize: '0.92rem' }}>{transcript}</p>
            </div>
          )}

          {error && <p className="t-body" role="alert" style={{ color: 'var(--clay)', marginTop: '0.6rem', fontSize: '0.9rem' }}>{error}</p>}
        </div>

        {/* Get feedback */}
        {transcript && !feedback && (
          <button onClick={handleGetFeedback} disabled={loading} className="btn btn-primary btn-cta w-full" style={{ marginTop: '1.25rem' }}>
            {loading ? 'Analyzing your answer…' : 'Get feedback'}
            <span className="btn-cta__arrow" aria-hidden="true"><IconArrow /><IconArrow /></span>
          </button>
        )}

        {/* Feedback */}
        {feedback && (
          <section className="glass rise" style={{ padding: 'clamp(1.25rem, 4vw, 1.5rem)', marginTop: '1.5rem', borderRadius: 18 }} aria-live="polite">
            <div className="flex items-center gap-3 flex-wrap" style={{ marginBottom: '1rem' }}>
              <span className="tag tag--seen"><IconCheck /> Heard</span>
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
                    <div key={i} className="flex gap-2 rounded-lg" style={{ background: 'color-mix(in srgb, var(--ink) 6%, transparent)', padding: '0.5rem 0.7rem' }}>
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
                    <div key={i} className="flex gap-2 rounded-lg" style={{ background: 'color-mix(in srgb, var(--ink) 6%, transparent)', padding: '0.5rem 0.7rem' }}>
                      <span style={{ color: 'var(--ember-ink)', marginTop: '0.25rem', flexShrink: 0 }}><IconArrow size={14} /></span>
                      <p className="t-body" style={{ color: 'var(--ink)', fontSize: '0.9rem' }}>{imp}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {feedback.better_answer && (
              <div className="rounded-xl" style={{ padding: '0.85rem', border: '1px solid var(--anchor)', background: 'color-mix(in srgb, var(--anchor) 8%, transparent)' }}>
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
    </div>
  )
}
