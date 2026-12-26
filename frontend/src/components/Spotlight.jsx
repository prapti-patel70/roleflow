import { useEffect } from 'react'

// Moves the glass "light" under your finger or cursor on glass panels, buttons and cards.
const SEL = '.glass, .btn, .card-link, .action-card, .hl'

export default function Spotlight() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const move = (e) => {
      const el = e.target.closest?.(SEL)
      if (!el) return
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        el.style.setProperty('--sx', `${e.clientX - r.left}px`)
        el.style.setProperty('--sy', `${e.clientY - r.top}px`)
      })
    }
    document.addEventListener('pointermove', move, { passive: true })
    return () => {
      document.removeEventListener('pointermove', move)
      cancelAnimationFrame(raf)
    }
  }, [])
  return null
}