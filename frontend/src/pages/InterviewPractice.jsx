import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTheme } from '../context/ThemeContext'

const QUESTION_BANK = {
  general: {
    label: 'General',
    icon: '💬',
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
    icon: '🧠',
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
    icon: '⚙️',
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
    icon: '🎯',
    questions: [
      "Describe a time you led a team through a difficult project.",
      "How do you motivate team members who are underperforming?",
      "Tell me about a decision you made that others disagreed with.",
      "How do you give constructive feedback?",
      "Describe your leadership style with an example.",
    ],
  },
}

export default function InterviewPractice() {
  const { isDark } = useTheme()
  const [category, setCategory] = useState('general')
  const [currentQ, setCurrentQ] = useState(0)
  const [transcript, setTranscript] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(false)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')
  const [scores, setScores] = useState({})     // { "general-0": 8, "behavioral-2": 6, ... }
  const [attempts, setAttempts] = useState({}) // { "general-0": 3, ... }

  const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'
  const cardBg = isDark ? '#1E293B' : '#FFFFFF'
  const cardBorder = isDark ? '#334155' : '#BAE6FD'
  const innerBg = isDark ? '#0C1929' : '#F0F9FF'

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
      toast.error('Voice recognition not supported. Try Chrome.')
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onstart = () => {
      setRecording(true)
      toast('Recording... Speak now!', { icon: '🎤' })
    }
    recognition.onend = () => setRecording(false)
    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript
      setTranscript(text)
      toast.success('Got your answer!')
    }
    recognition.onerror = () => {
      setRecording(false)
      toast.error('Could not capture voice. Please try again.')
    }
    recognition.start()
  }

  const handleGetFeedback = async () => {
    if (!transcript.trim()) return setError('Please record your answer first.')
    const loadingToast = toast.loading('Analyzing your answer...')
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
          if (attemptCount > 0) toast.success(`🎉 New best score! ${data.score}/10`)
          else toast.success('Feedback ready!', { id: loadingToast })
        } else {
          toast.success(`Feedback ready! Best: ${currentBest}/10`, { id: loadingToast })
        }
      } else {
        toast.success('Feedback ready!', { id: loadingToast })
      }
    } catch {
      setError('Something went wrong. Make sure the backend is running.')
      toast.error('Something went wrong. Please try again.', { id: loadingToast })
    }
    setLoading(false)
  }

  const retryQuestion = () => {
    setTranscript('')
    setFeedback(null)
    setError('')
    toast('Try again! Aim for a higher score 💪', { icon: '🔄' })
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
    <div className="max-w-4xl mx-auto px-6 py-12 animate-fade-in-up">
      <h1 className="text-4xl font-bold mb-2" style={{ color: textMain }}>🗣️ Interview Practice</h1>
      <p className="mb-6" style={{ color: textSub }}>
        Practice answering interview questions out loud. Retry any question to beat your best score!
      </p>

      {/* Overall Progress */}
      <div
        className="rounded-xl border p-4 mb-6 flex items-center justify-between"
        style={{ backgroundColor: cardBg, borderColor: cardBorder }}
      >
        <div>
          <p className="text-xs" style={{ color: textSub }}>Overall Progress</p>
          <p className="text-lg font-bold" style={{ color: textMain }}>
            {totalAnswered} / {totalQuestions} questions answered
          </p>
        </div>
        <div className="text-4xl">🏆</div>
      </div>

      {/* Category Selector */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {Object.entries(QUESTION_BANK).map(([key, cat]) => (
          <button
            key={key}
            onClick={() => changeCategory(key)}
            className="px-4 py-2 rounded-full font-semibold text-sm transition"
            style={{
              backgroundColor: category === key ? '#0EA5E9' : cardBg,
              color: category === key ? '#FFFFFF' : textSub,
              border: `1px solid ${category === key ? '#0EA5E9' : cardBorder}`,
            }}
          >
            {cat.icon} {cat.label}
          </button>
        ))}
      </div>

      {/* Question Progress Bars */}
      <div className="flex gap-2 mb-6">
        {questions.map((_, i) => (
          <div
            key={i}
            className="h-2 flex-1 rounded-full transition cursor-pointer"
            onClick={() => {
              setCurrentQ(i)
              setTranscript('')
              setFeedback(null)
            }}
            style={{
              backgroundColor: i === currentQ
                ? '#0EA5E9'
                : scores[`${category}-${i}`]
                  ? '#10B981'
                  : cardBorder,
            }}
          />
        ))}
      </div>

      {/* Question Card */}
      <div
        className="rounded-xl border p-6 mb-6"
        style={{ backgroundColor: cardBg, borderColor: cardBorder }}
      >
        <div className="flex items-center justify-between mb-4">
          <span
            className="text-sm font-bold px-3 py-1 rounded-full"
            style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
          >
            Question {currentQ + 1} of {questions.length}
          </span>
          {bestScore && (
            <span
              className="text-sm font-bold px-3 py-1 rounded-full"
              style={{ backgroundColor: '#10B981', color: '#FFFFFF' }}
            >
              🏆 Best: {bestScore}/10
            </span>
          )}
        </div>
        <h2 className="text-xl font-semibold" style={{ color: textMain }}>
          {questions[currentQ]}
        </h2>
        {attemptCount > 0 && (
          <p className="text-xs mt-2" style={{ color: textSub }}>
            Attempts: {attemptCount}
          </p>
        )}
      </div>

      {/* Answer Card */}
      <div
        className="rounded-xl border p-6 mb-6"
        style={{ backgroundColor: cardBg, borderColor: cardBorder }}
      >
        <h3 className="font-bold mb-4" style={{ color: textMain }}>🎤 Your Answer</h3>

        <button
          onClick={startRecording}
          disabled={recording}
          className="w-full py-4 rounded-xl font-bold text-lg mb-4 transition"
          style={{
            backgroundColor: recording ? '#EF4444' : '#0EA5E9',
            color: '#FFFFFF',
          }}
        >
          {recording ? '🔴 Recording... Speak now' : '🎤 Click to Start Speaking'}
        </button>

        {transcript && (
          <div className="rounded-lg p-4" style={{ backgroundColor: innerBg }}>
            <p className="text-sm font-semibold mb-1" style={{ color: textSub }}>Your answer:</p>
            <p className="text-sm" style={{ color: textMain }}>{transcript}</p>
          </div>
        )}

        {error && <p className="text-sm mt-2" style={{ color: '#E08B8B' }}>{error}</p>}
      </div>

      {/* Get Feedback Button */}
      {transcript && !feedback && (
        <button
          onClick={handleGetFeedback}
          disabled={loading}
          className="w-full font-bold py-4 rounded-xl text-lg transition hover:opacity-90 disabled:opacity-50 mb-6"
          style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
        >
          {loading ? '🧠 Analyzing your answer...' : '🧠 Get AI Feedback'}
        </button>
      )}

      {/* Feedback Card */}
      {feedback && (
        <div
          className="rounded-xl border p-6 mb-6"
          style={{ backgroundColor: cardBg, borderColor: cardBorder }}
        >
          <h3 className="text-xl font-bold mb-4" style={{ color: textMain }}>📊 AI Feedback</h3>

          {feedback.score && (
            <div className="flex items-center gap-4 mb-4">
              <div
                className="text-5xl font-bold"
                style={{
                  color: feedback.score >= 8 ? '#10B981' : feedback.score >= 6 ? '#F59E0B' : '#EF4444',
                }}
              >
                {feedback.score}/10
              </div>
              <div className="flex-1">
                <p className="font-semibold" style={{ color: textMain }}>{feedback.overall}</p>
                {bestScore && feedback.score < bestScore && (
                  <p className="text-xs mt-1" style={{ color: textSub }}>
                    Your best: {bestScore}/10 — try again to beat it!
                  </p>
                )}
              </div>
            </div>
          )}

          {feedback.strengths && (
            <div className="mb-4">
              <h4 className="font-bold mb-2" style={{ color: '#10B981' }}>✅ Strengths</h4>
              {feedback.strengths.map((s, i) => (
                <div
                  key={i}
                  className="flex gap-2 p-2 rounded-lg mb-1"
                  style={{ backgroundColor: innerBg }}
                >
                  <span style={{ color: '#10B981' }}>+</span>
                  <p className="text-sm" style={{ color: textMain }}>{s}</p>
                </div>
              ))}
            </div>
          )}

          {feedback.improvements && (
            <div className="mb-4">
              <h4 className="font-bold mb-2" style={{ color: '#F59E0B' }}>💡 Improvements</h4>
              {feedback.improvements.map((imp, i) => (
                <div
                  key={i}
                  className="flex gap-2 p-2 rounded-lg mb-1"
                  style={{ backgroundColor: innerBg }}
                >
                  <span style={{ color: '#F59E0B' }}>→</span>
                  <p className="text-sm" style={{ color: textMain }}>{imp}</p>
                </div>
              ))}
            </div>
          )}

          {feedback.better_answer && (
            <div
              className="rounded-lg p-4"
              style={{ backgroundColor: innerBg, border: '1px solid #0EA5E9' }}
            >
              <h4 className="font-bold mb-2" style={{ color: '#0EA5E9' }}>💬 Suggested Better Answer</h4>
              <p className="text-sm" style={{ color: textMain }}>{feedback.better_answer}</p>
            </div>
          )}
        </div>
      )}

      {/* Action Buttons */}
      {feedback && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            onClick={retryQuestion}
            className="font-bold py-4 rounded-xl transition hover:opacity-90"
            style={{ backgroundColor: '#F59E0B', color: '#FFFFFF' }}
          >
            🔄 Retry
          </button>
          <button
            onClick={prevQuestion}
            className="font-bold py-4 rounded-xl transition hover:opacity-90"
            style={{ backgroundColor: cardBg, color: textMain, border: `1px solid ${cardBorder}` }}
          >
            ← Previous
          </button>
          <button
            onClick={nextQuestion}
            className="font-bold py-4 rounded-xl transition hover:opacity-90"
            style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  )
}