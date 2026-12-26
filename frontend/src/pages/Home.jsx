import { useState } from 'react'
import { Link } from 'react-router-dom'
import { IconArrow, IconCheck } from '../components/icons'
import PaperStack from '../components/PaperStack'

// Set to false to bring back the original "Your applications" card.
const USE_PAPER_STACK = true

const APPS = [
  { role: 'Backend intern · fintech', days: 21 },
  { role: 'New-grad SWE · SaaS', days: 14 },
  { role: 'SDE I · product company', days: 9 },
]

const PERKS = [
  { t: 'Real feedback', d: 'Not just guesswork' },
  { t: 'Stronger applications', d: 'Guided by what matters' },
  { t: 'A brighter next step', d: 'Move forward with confidence' },
]

const BEATS = [
  { n: '01', t: 'The silence', d: 'Applications go out. No replies.' },
  { n: '02', t: 'The understanding', d: 'Get clear, personalized feedback.' },
  { n: '03', t: 'A stronger answer', d: 'Make your next application count.' },
]

const STAGES = [
  { n: '01', to: '/upload', title: 'Upload your resume', desc: 'Start here. Everything after this is about you — not a keyword filter.', cue: 'Read in full' },
  { n: '02', to: '/jobs', title: 'See which roles actually fit', desc: 'Real open positions, scored against your resume, with the reason behind every score.', cue: 'Matched, not guessed' },
  { n: '03', to: '/rejection', title: 'Rejection autopsy', desc: 'Paste the job description and your resume. Roleflow tells you exactly why you were passed over — the real reason, the issues, and the fix. The thing the silence never told you.', cue: 'No one else does this', featured: true },
  { n: '04', to: '/interview', title: 'Practice interviews out loud', desc: 'Answer real questions by voice and get feedback on what you actually said.', cue: 'Heard, then scored' },
  { n: '05', to: '/dreamjob', title: 'Plan the path to your dream role', desc: 'A six-month roadmap from where you are now to the job you actually want.', cue: 'Where you are, to there' },
]

// The entrance cascade plays on a fresh page load and stays quiet when you
// navigate back to Home later in the session (see original comment: StrictMode-safe).
const loadedAt = performance.now()
const ENTRANCE_WINDOW_MS = 1500

const SOON = [
  { title: 'Job market pulse', desc: 'Which skills are in demand right now, and what to learn next.' },
  { title: 'Career DNA profile', desc: 'The kind of work you fit, matched to roles that suit how you work.' },
]

// The original hero card, kept so it can be switched back on.
function SeenCard({ enter }) {
  return (
    <div className={`card ${enter('rise d3')}`} style={{ padding: '1.25rem' }}>
      <p className="t-mono" style={{ color: 'var(--muted)', marginBottom: '0.5rem' }}>Your applications</p>
      <ul>
        {APPS.map((a, i) => (
          <li
            key={a.role}
            className="flex items-center justify-between gap-3"
            style={{ padding: '0.85rem 0', borderTop: i ? '1px solid var(--line)' : 'none' }}
          >
            <span style={{ color: 'var(--muted)', fontSize: '0.95rem' }}>{a.role}</span>
            <span className="flex items-center gap-2 shrink-0">
              <span className="t-mono nums" style={{ color: 'var(--muted)', textTransform: 'none', letterSpacing: 0 }}>{a.days}d</span>
              <span className="tag tag--muted">No reply</span>
            </span>
          </li>
        ))}
      </ul>
      <div style={{ marginTop: '0.25rem', paddingTop: '1rem', borderTop: '1px solid var(--line)' }}>
        <div className="flex items-center justify-between gap-3">
          <span style={{ color: 'var(--ink)', fontWeight: 600 }}>Roleflow</span>
          <span className="tag tag--seen"><IconCheck /> Seen</span>
        </div>
        <p className="t-body" style={{ color: 'var(--muted)', fontSize: '0.95rem', marginTop: '0.5rem' }}>
          Read your resume in full — here's what the silence meant.
        </p>
      </div>
    </div>
  )
}

export default function Home() {
  const [entering] = useState(() => performance.now() - loadedAt < ENTRANCE_WINDOW_MS)
  const enter = (classes) => (entering ? classes : '')

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">

      {/* Hero — lead with the silence, then answer it */}
      <section className="grid gap-10 md:grid-cols-2 md:items-center">
        <div>
          <h1 className={`t-hero ${enter('rise')}`}>
            You applied to dozens of roles.<br />
            <span style={{ color: 'var(--ember-ink)' }}>Nobody wrote back.</span>
          </h1>
          <p className={`t-body ${enter('rise d1')}`} style={{ color: 'var(--muted)', marginTop: '1.25rem', maxWidth: '46ch' }}>
            The silence is the hard part — no reason, no feedback, no idea if anyone read your name.
            Roleflow reads your resume the way a recruiter never got to, and tells you what that silence meant.
          </p>
          <div className={`${enter('rise d2')} flex flex-col sm:flex-row gap-3`} style={{ marginTop: '2rem' }}>
            <Link to="/upload" className="btn btn-primary btn-cta w-full sm:w-auto">
              Upload resume
              <span className="btn-cta__arrow" aria-hidden="true">
                <IconArrow />
                <IconArrow />
              </span>
            </Link>
            <a href="#flow" className="btn btn-ghost w-full sm:w-auto">See how it works</a>
          </div>

          {/* Glass perks bar */}
          <div className={`glass ${enter('rise d3')}`} style={{ marginTop: '2rem', padding: '0.9rem 1.1rem', borderRadius: '16px' }}>
            <ul className="grid gap-3 sm:grid-cols-3">
              {PERKS.map((p) => (
                <li key={p.t} className="flex items-start gap-2">
                  <span style={{ color: 'var(--ember-ink)', marginTop: '2px' }}><IconCheck /></span>
                  <span>
                    <b className="block" style={{ fontSize: '0.8rem' }}>{p.t}</b>
                    <span style={{ color: 'var(--muted)', fontSize: '0.72rem' }}>{p.d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Hero visual: lit desk with tilted resume sheets and the SEEN stamp */}
        {USE_PAPER_STACK ? (
          <div className={enter('rise d3')}>
            <PaperStack />
          </div>
        ) : (
          <SeenCard enter={enter} />
        )}

        {/* Glass 3-step strip */}
        <ol className={`md:col-span-2 grid gap-3 sm:grid-cols-3 ${enter('rise d4')}`}>
          {BEATS.map((b) => (
            <li key={b.n} className="glass" style={{ padding: '1rem 1.1rem', borderRadius: '14px' }}>
              <span className="t-mono nums" style={{ color: 'var(--ember-ink)' }}>{b.n}</span>
              <b className="t-mono block" style={{ marginTop: '0.35rem', color: 'var(--ink)' }}>{b.t}</b>
              <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{b.d}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* The flow — five real features as stages down the thread */}
      <section id="flow" style={{ marginTop: 'clamp(4rem, 8vw, 6rem)', scrollMarginTop: '5rem' }}>
        <p className={`t-mono ${enter('rise d4')}`} style={{ color: 'var(--muted)' }}>What Roleflow does</p>
        <h2 className={`t-h2 ${enter('rise d5')}`} style={{ marginTop: '0.5rem' }}>From silence to a straight answer</h2>

        <div className="thread flex flex-col gap-2" style={{ marginTop: '2rem' }}>
          {STAGES.map((s, i) =>
            s.featured ? (
              <Link
                key={s.to}
                to={s.to}
                className={`${enter(`rise d${i + 6}`)} card-link group rounded-2xl border`}
                style={{ borderColor: 'var(--ember)', background: 'var(--surface)', boxShadow: '0 0 0 4px var(--seen-glow)', padding: 'clamp(1.5rem, 4vw, 2rem)', marginBlock: '0.5rem' }}
              >
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="t-mono nums" style={{ color: 'var(--ember-ink)' }}>{s.n}</span>
                  <span className="tag tag--seen"><IconCheck /> {s.cue}</span>
                </div>
                <h3 className="t-h2" style={{ marginTop: '0.75rem' }}>{s.title}</h3>
                <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.5rem', maxWidth: '54ch' }}>{s.desc}</p>
                <span className="inline-flex items-center gap-2" style={{ color: 'var(--ember-ink)', fontWeight: 600, marginTop: '1.25rem' }}>
                  Analyze a rejection
                  <span className="arrow-nudge"><IconArrow /></span>
                </span>
              </Link>
            ) : (
              <Link
                key={s.to}
                to={s.to}
                className={`${enter(`rise d${i + 6}`)} card-link group flex items-start gap-4 rounded-xl p-4 sm:p-5`}
                style={{ border: '1px solid var(--line)' }}
              >
                <span className="t-mono nums" style={{ color: 'var(--muted)', paddingTop: '0.15rem' }}>{s.n}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="t-h3">{s.title}</h3>
                  <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.25rem' }}>{s.desc}</p>
                  <span className="tag tag--muted" style={{ marginTop: '0.75rem' }}>{s.cue}</span>
                </div>
                <span className="shrink-0 self-center arrow-nudge" style={{ color: 'var(--muted)' }}><IconArrow /></span>
              </Link>
            )
          )}
        </div>
      </section>

      {/* Honestly-labelled, not-yet-built */}
      <section style={{ marginTop: 'clamp(3.5rem, 7vw, 5rem)' }}>
        <div className="flex items-center gap-3">
          <p className="t-mono" style={{ color: 'var(--muted)' }}>Not yet</p>
          <span className="tag tag--muted">Coming soon</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2" style={{ marginTop: '1.25rem' }}>
          {SOON.map((f) => (
            <div key={f.title} className="rounded-xl p-5" style={{ border: '1px dashed var(--line)', background: 'transparent' }}>
              <h3 className="t-h3" style={{ color: 'var(--muted)' }}>{f.title}</h3>
              <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.25rem' }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section
        className="rounded-2xl"
        style={{ marginTop: 'clamp(4rem, 8vw, 6rem)', padding: 'clamp(1.5rem, 5vw, 2.5rem)', border: '1px solid var(--line)', background: 'var(--surface)' }}
      >
        <h2 className="t-h2">Start with the one thing you control.</h2>
        <p className="t-body" style={{ color: 'var(--muted)', marginTop: '0.5rem', maxWidth: '48ch' }}>
          Upload your resume. In a minute you'll know how it reads, where it fits, and what the silence has been about.
        </p>
        <Link to="/upload" className="btn btn-primary w-full sm:w-auto" style={{ marginTop: '1.5rem' }}>Upload resume</Link>
      </section>

    </div>
  )
}
