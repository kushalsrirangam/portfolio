import { useCallback, useEffect, useState } from "react";
import skills from "../../data/skills";
import milestones from "../../data/timeline";
import achievements from "../../data/achievements";
import projects from "../../data/projects";
import contact from "../../data/contact";

function Title() {
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-cyan-400 font-display text-3xl font-bold">KSR</div>
      <h2 className="mt-8 font-display text-4xl font-bold sm:text-6xl">{contact.name}</h2>
      <p className="mt-3 text-xl text-cyan-300 sm:text-2xl">{contact.title}</p>
      <p className="mt-6 max-w-2xl text-slate-400">
        Multi-agent AI · Computer vision · RAG · Cloud · Data storytelling
      </p>
    </div>
  );
}

function Stack() {
  const byType = {};
  skills.forEach((s) => (byType[s.type] = [...(byType[s.type] || []), s]));
  return (
    <div className="flex h-full flex-col">
      <h2 className="font-display text-3xl font-bold sm:text-4xl">Tech stack</h2>
      <div className="mt-6 grid flex-1 content-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(byType).map(([type, list]) => (
          <div key={type} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <div className="text-xs uppercase tracking-widest text-cyan-300">{type}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {list.map((s) => (
                <span key={s.name} className="rounded-lg bg-white/10 px-2.5 py-1 text-sm">
                  <span aria-hidden="true">{s.icon}</span> {s.name}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Journey() {
  return (
    <div className="flex h-full flex-col">
      <h2 className="font-display text-3xl font-bold sm:text-4xl">Journey</h2>
      <ol className="relative mt-8 flex-1 space-y-5 border-l border-cyan-400/40 pl-6">
        {milestones.map((m) => (
          <li key={m.title} className="relative">
            <span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full bg-cyan-400" />
            <div className="text-sm text-cyan-300">{m.date}</div>
            <div className="text-lg font-semibold">{m.title}</div>
            <div className="text-sm text-slate-400">{m.org}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Highlights() {
  return (
    <div className="flex h-full flex-col">
      <h2 className="font-display text-3xl font-bold sm:text-4xl">Recognition & latest work</h2>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {achievements.map((a) => (
          <div key={a.title} className="rounded-xl border border-amber-300/30 bg-amber-300/[0.06] p-5">
            <div className="text-3xl" aria-hidden="true">{a.icon}</div>
            <div className="mt-3 font-semibold">{a.title}</div>
            <div className="text-sm text-amber-200/80">{a.date}</div>
            <p className="mt-2 text-sm text-slate-400">{a.description}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-xl border border-cyan-400/30 bg-cyan-400/[0.06] p-5">
        <div className="text-xs uppercase tracking-widest text-cyan-300">Latest project</div>
        <div className="mt-2 text-lg font-semibold">{projects[0].title}</div>
        <p className="mt-1 text-sm text-slate-400">{projects[0].description}</p>
      </div>
    </div>
  );
}

function Talk() {
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <h2 className="font-display text-4xl font-bold sm:text-5xl">{"Let's talk"}</h2>
      <p className="mt-4 text-slate-400">Open to AI, data and cloud engineering roles.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a href={`mailto:${contact.email}`} className="rounded-lg bg-cyan-500 px-5 py-2.5 font-semibold text-slate-950 hover:bg-cyan-400">Email me</a>
        <a href={contact.linkedin} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-white/20 px-5 py-2.5 font-semibold hover:bg-white/10">LinkedIn</a>
        <a href={contact.resume} download className="rounded-lg border border-white/20 px-5 py-2.5 font-semibold hover:bg-white/10">Resume</a>
      </div>
    </div>
  );
}

const SLIDES = [Title, Stack, Journey, Highlights, Talk];

// The meeting-room TV: a short slideshow. Arrow keys or the buttons move.
export default function PresentationApp() {
  const [i, setI] = useState(0);
  const go = useCallback((d) => setI((n) => Math.min(Math.max(n + d, 0), SLIDES.length - 1)), []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") go(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const Slide = SLIDES[i];
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#04060b] p-3 pt-20 text-white sm:p-8">
      {/* 16:9 like a real TV on wide screens; full height on phones */}
      <div className="relative flex h-full w-full max-w-6xl flex-col sm:aspect-video sm:h-auto sm:max-h-full overflow-hidden rounded-xl bg-[radial-gradient(ellipse_at_top_left,#13233b_0%,#070b14_60%)] p-6 shadow-2xl ring-1 ring-white/10 sm:p-12">
        <div key={i} className="min-h-0 flex-1 overflow-y-auto animate-[fadein_.4s_ease]">
          <Slide />
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button onClick={() => go(-1)} disabled={i === 0} aria-label="Previous slide"
            className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-30 hover:bg-white/10">←</button>
          <div className="flex flex-1 justify-center gap-2" role="tablist" aria-label="Slides">
            {SLIDES.map((_, n) => (
              <button key={n} onClick={() => setI(n)} aria-label={`Slide ${n + 1}`} aria-current={n === i}
                className={`h-2 rounded-full transition-all ${n === i ? "w-8 bg-cyan-400" : "w-2 bg-white/30 hover:bg-white/60"}`} />
            ))}
          </div>
          <button onClick={() => go(1)} disabled={i === SLIDES.length - 1} aria-label="Next slide"
            className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-30 hover:bg-white/10">→</button>
        </div>
      </div>
    </div>
  );
}
