import { useCallback, useEffect, useState } from "react";
import skills from "../../data/skills";

// The TV is the home of "Skills": an overview, then one slide per category
// with each tool and the projects it was used in.
const CATEGORIES = Object.entries(
  skills.reduce((acc, s) => ({ ...acc, [s.type]: [...(acc[s.type] || []), s] }), {})
);

function Overview({ go }) {
  return (
    <div className="flex h-full flex-col justify-center">
      <p className="text-sm uppercase tracking-[0.3em] text-cyan-300">Skills</p>
      <h2 className="mt-2 font-display text-4xl font-bold sm:text-6xl">Tech stack</h2>
      <p className="mt-4 text-slate-400">
        {skills.length} tools across {CATEGORIES.length} areas. Pick one, or use the arrow keys.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        {CATEGORIES.map(([type, list], i) => (
          <button key={type} onClick={() => go(i + 1)}
            className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-left transition hover:border-cyan-400/60 hover:bg-white/[0.08]">
            <div className="font-semibold">{type}</div>
            <div className="text-xs text-slate-400">{list.length} tools</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function Category({ type, list }) {
  return (
    <div className="flex h-full flex-col">
      <p className="text-sm uppercase tracking-[0.3em] text-cyan-300">Skills</p>
      <h2 className="mt-2 font-display text-3xl font-bold sm:text-5xl">{type}</h2>
      <div className="mt-8 grid content-start gap-4 sm:grid-cols-2">
        {list.map((s) => (
          <div key={s.name} className="flex gap-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <span className="text-3xl" aria-hidden="true">{s.icon}</span>
            <div>
              <div className="text-lg font-semibold">{s.name}</div>
              <div className="mt-1 text-sm text-slate-400">Used in {s.projects.join(", ")}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const SLIDE_COUNT = CATEGORIES.length + 1;

// The meeting-room TV: a short slideshow. Arrow keys or the buttons move.
export default function PresentationApp() {
  const [i, setI] = useState(0);
  const go = useCallback((n) => setI(Math.min(Math.max(n, 0), SLIDE_COUNT - 1)), []);
  const step = useCallback((d) => setI((n) => Math.min(Math.max(n + d, 0), SLIDE_COUNT - 1)), []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") step(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  const slide = i === 0 ? <Overview go={go} /> : <Category type={CATEGORIES[i - 1][0]} list={CATEGORIES[i - 1][1]} />;

  return (
    <div className="flex h-full w-full items-center justify-center bg-[#04060b] p-3 pt-20 text-white sm:p-8">
      {/* 16:9 like a real TV on wide screens; full height on phones */}
      <div className="relative flex h-full w-full max-w-6xl flex-col sm:aspect-video sm:h-auto sm:max-h-full overflow-hidden rounded-xl bg-[radial-gradient(ellipse_at_top_left,#13233b_0%,#070b14_60%)] p-6 shadow-2xl ring-1 ring-white/10 sm:p-12">
        <div key={i} className="min-h-0 flex-1 overflow-y-auto animate-[fadein_.4s_ease]">
          {slide}
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button onClick={() => step(-1)} disabled={i === 0} aria-label="Previous slide"
            className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-30 hover:bg-white/10">←</button>
          <div className="flex flex-1 justify-center gap-2" role="tablist" aria-label="Slides">
            {Array.from({ length: SLIDE_COUNT }, (_, n) => (
              <button key={n} onClick={() => go(n)} aria-label={`Slide ${n + 1}`} aria-current={n === i}
                className={`h-2 rounded-full transition-all ${n === i ? "w-8 bg-cyan-400" : "w-2 bg-white/30 hover:bg-white/60"}`} />
            ))}
          </div>
          <button onClick={() => step(1)} disabled={i === SLIDE_COUNT - 1} aria-label="Next slide"
            className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-30 hover:bg-white/10">→</button>
        </div>
      </div>
    </div>
  );
}
