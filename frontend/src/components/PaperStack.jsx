import { useEffect, useRef } from "react";

// x, y are % of the sheet's own size. Alex is at the back, Taylor on top.
const SHEETS = [
  { name: "Alex Chen", role: "Product Designer", skills: ["Figma", "Research", "Prototyping"], x: 18, y: -44, r: -8, d: 1.2, z: 1, stamp: true },
  { name: "Jordan Park", role: "Software Engineer", skills: ["Python", "React", "SQL"], x: 0, y: 0, r: -5, d: 0.8, z: 2 },
  { name: "Taylor Kim", role: "Marketing Manager", skills: ["SEO", "Analytics", "Campaigns"], x: -20, y: 44, r: -10, d: 0.5, z: 3 },
];

function Plant({ className }) {
  return (
    <svg className={`rf-plant ${className}`} viewBox="0 0 100 160" aria-hidden="true">
      <path d="M50 160C40 110 10 90 8 40c30 10 44 50 42 120z" fill="#3d5a3a" />
      <path d="M52 160C60 100 90 80 94 20c-34 14-46 60-42 140z" fill="#4c6b45" />
      <path d="M50 160C48 100 52 60 50 0c-10 50-8 110 0 160z" fill="#35502f" />
    </svg>
  );
}

export default function PaperStack() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const move = (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", (((e.clientX - r.left) / r.width) - 0.5) * 2);
        el.style.setProperty("--my", (((e.clientY - r.top) / r.height) - 0.5) * 2);
      });
    };
    const leave = () => {
      el.style.setProperty("--mx", 0);
      el.style.setProperty("--my", 0);
    };

    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div ref={ref} className="rf-stage" aria-hidden="true">
      <div className="rf-glowbg" />
      <div className="rf-lamphead" />
      <Plant className="rf-plant--l" />
      <Plant className="rf-plant--r" />
      <div className="rf-side">PEOPLE PROGRESS BELONG HERE</div>

      {SHEETS.map((s, i) => (
        <div
          key={s.name}
          className="rf-sheet"
          style={{ "--x": s.x, "--y": s.y, "--r": s.r, "--d": s.d, zIndex: s.z }}
        >
          <div className="rf-face" style={{ animationDelay: `${-i * 2}s` }}>
            <h3>{s.name}</h3>
            <p>{s.role}</p>
            <small>EXPERIENCE</small>
            <div className="rf-lines" />
            <small>EDUCATION</small>
            <div className="rf-lines rf-lines--s" />
            <small>SKILLS</small>
            <div className="rf-chips">
              {s.skills.map((k) => <span key={k}>{k}</span>)}
            </div>
            {s.stamp && <div className="rf-stamp">SEEN</div>}
          </div>
        </div>
      ))}

      <div className="rf-cast" />
      <div className="rf-books">
        <div className="rf-book">Better<br />Applications</div>
        <div className="rf-book">Brighter<br />Futures</div>
      </div>
      <div className="rf-pen" />
      <div className="glass rf-chip"><span className="rf-dot" /> Resume read in full</div>
    </div>
  );
}