import { IconCheck } from './icons'

function Plant({ className }) {
  return (
    <svg className={`pg-plant ${className}`} viewBox="0 0 100 160" aria-hidden="true">
      <path d="M50 160C40 110 10 90 8 40c30 10 44 50 42 120z" fill="#3d5a3a" />
      <path d="M52 160C60 100 90 80 94 20c-34 14-46 60-42 140z" fill="#4c6b45" />
      <path d="M50 160C48 100 52 60 50 0c-10 50-8 110 0 160z" fill="#35502f" />
    </svg>
  )
}

// Shared hero used by every page: glass tag, headline, text, buttons,
// glass perks bar, a lit visual on the right and a vertical side text.
export default function PageHero({ eyebrow, title, sub, actions, perks = [], side, children }) {
  return (
    <section className="pg-hero">
      <Plant className="pg-plant--l" />
      <Plant className="pg-plant--r" />

      <div className="pg-copy">
        <span className="glass pg-pill rise"><i />{eyebrow}</span>
        <h1 className="pg-title rise d1">{title}</h1>
        <p className="t-body pg-sub rise d2">{sub}</p>
        {actions && <div className="pg-actions rise d3">{actions}</div>}
        {perks.length > 0 && (
          <ul className="glass pg-perks rise d4">
            {perks.map((p) => (
              <li key={p.t} className="pg-perk">
                <span className="pg-check" aria-hidden="true"><IconCheck /></span>
                <span><b>{p.t}</b><small>{p.d}</small></span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="pg-visual rise d2">
        <div className="rf-lamphead" aria-hidden="true" />
        {children}
      </div>

      {side && <div className="pg-side" aria-hidden="true">{side}</div>}
    </section>
  )
}