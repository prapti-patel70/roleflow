import { useState } from 'react'
import { useTheme } from '../context/ThemeContext'

const QUESTIONS = [
  "Tell me about yourself and your background.",
  "What is your greatest strength and how have you used it?",
  "Describe a challenging situation you faced and how you handled it.",
  "Where do you see yourself in 5 years?",
  "Why do you want to work for this company?",
  "What is your biggest weakness and how are you improving it?",
  "Describe a time you worked in a team and your role in it.",
  "How do you handle pressure and tight deadlines?",
]

export default function InterviewPractice() {
  const { isDark } = useTheme()
  const [currentQ, setCurrentQ] = useState(0)
  const [transcript, setTranscript] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(false)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')
  const [answered, setAnswered] = useState([])

  const textMain = isDark ? '#F1F5F9' : '#0F172A'
  const textSub = isDark ? '#94A3B8' : '#64748B'
  const cardBg = isDark ? '#1E293B' : '#FFFFFF'
  const cardBorder = isDark ? '#334155' : '#BAE6FD'
  const inputBg = isDark ? '#0C1929' : '#F0F9FF'
  const startRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setError('Your browser does not support voice recognition. Try Chrome.')
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onstart = () => setRecording(true)
    recognition.onend = () => setRecording(false)
    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript
      setTranscript(text)
    }
    recognition.onerror = () => {
      setRecording(false)
      setError('Could not capture voice. Please try again.')
    }
    recognition.start()
  }

  const handleGetFeedback = async () => {
    if (!transcript.trim()) return setError('Please record your answer first.')
    setLoading(true)
    setError('')
    setFeedback(null)
    try {
      const res = await fetch('http://127.0.0.1:8000/interview-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: QUESTIONS[currentQ], answer: transcript }),
      })
      const data = await res.json()
      setFeedback(data)
      setAnswered([...answered, currentQ])
    } catch {
      setError('Something went wrong. Make sure the backend is running.')
    }
    setLoading(false)
  }

  const nextQuestion = () => {
    setCurrentQ((prev) => (prev + 1) % QUESTIONS.length)
    setTranscript('')
    setFeedback(null)
    setError('')
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-12 animate-fade-in-up">
      <h1 className="text-4xl font-bold mb-2" style={{ color: textMain }}>🗣️ Interview Practice</h1>
      <p className="mb-8" style={{ color: textSub }}>
        Practice answering interview questions out loud. AI will score your answer and give feedback.
      </p>

      <div className="flex gap-2 mb-8">
        {QUESTIONS.map((_, i) => (
          <div
            key={i}
            className="h-2 flex-1 rounded-full transition"
            style={{
              backgroundColor: i === currentQ ? '#0EA5E9' : answered.includes(i) ? '#5FBB8A' : cardBorder,
            }}
          />
        ))}
      </div>

      <div className="rounded-xl border p-6 mb-6" style={{ backgroundColor: cardBg, borderColor: cardBorder }}>
        <div className="flex items-center gap-3 mb-4">
          <span
            className="text-sm font-bold px-3 py-1 rounded-full"
            style={{ backgroundColor: '#0EA5E9', color: '#FFFFFF' }}
          >
            Question {currentQ + 1} of {QUESTIONS.length}
          </span>
        </div>
        <h2 className="text-xl font-semibold" style={{ color: textMain }}>{QUESTIONS[currentQ]}</h2>
      </div>

      <div className="rounded-xl border p-6 mb-6" style={{ backgroundColor: cardBg, borderColor: cardBorder }}>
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

      {transcript && !feedback && (
        <button
          onClick={handleGetFeedback}
          disabled={loading}
          className="w-full font-bold py-4 rounded-xl text-lg transition hover:opacity-90 disabled:opacity-50 mb-6"
          style={{ backgroundColor: '#B8A6E8', color: '#FFFFFF' }}
        >
          {loading ? '🧠 Analyzing your answer...' : '🧠 Get AI Feedback'}
        </button>
      )}

      {feedback && (
        <div className="rounded-xl border p-6 mb-6" style={{ backgroundColor: cardBg, borderColor: cardBorder }}>
          <h3 className="text-xl font-bold mb-4" style={{ color: textMain }}>📊 AI Feedback</h3>

          {feedback.score && (
            <div className="flex items-center gap-4 mb-4">
              <div
                className="text-5xl font-bold"
                style={{ color: feedback.score >= 8 ? '#5FBB8A' : feedback.score >= 6 ? '#D6A05C' : '#E08B8B' }}
              >
                {feedback.score}/10
              </div>
              <p className="font-semibold" style={{ color: textMain }}>{feedback.overall}</p>
            </div>
          )}

          {feedback.strengths && (
            <div className="mb-4">
              <h4 className="font-bold mb-2" style={{ color: '#5FBB8A' }}>✅ Strengths</h4>
              {feedback.strengths.map((s, i) => (
                <div key={i} className="flex gap-2 p-2 rounded-lg mb-1" style={{ backgroundColor: innerBg }}>
                  <span style={{ color: '#5FBB8A' }}>+</span>
                  <p className="text-sm" style={{ color: textMain }}>{s}</p>
                </div>
              ))}
            </div>
          )}

          {feedback.improvements && (
            <div className="mb-4">
              <h4 className="font-bold mb-2" style={{ color: '#D6A05C' }}>💡 Improvements</h4>
              {feedback.improvements.map((imp, i) => (
                <div key={i} className="flex gap-2 p-2 rounded-lg mb-1" style={{ backgroundColor: innerBg }}>
                  <span style={{ color: '#D6A05C' }}>→</span>
                  <p className="text-sm" style={{ color: textMain }}>{imp}</p>
                </div>
              ))}
            </div>
          )}

          {feedback.better_answer && (
            <div className="rounded-lg p-4" style={{ backgroundColor: innerBg, border: '1px solid #0EA5E9' }}>
              <h4 className="font-bold mb-2" style={{ color: '#0EA5E9' }}>💬 Suggested Better Answer</h4>
              <p className="text-sm" style={{ color: textMain }}>{feedback.better_answer}</p>
            </div>
          )}
        </div>
      )}

      {feedback && (
        <button
          onClick={nextQuestion}
          className="w-full font-bold py-4 rounded-xl text-lg transition hover:opacity-90"
          style={{ backgroundColor: '#5FBB8A', color: '#FFFFFF' }}
        >
          Next Question →
        </button>
      )}
    </div>
  )
}
