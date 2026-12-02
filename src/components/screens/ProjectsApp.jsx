import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import projects from "../../data/projects";

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);
  return now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function ProjectWindow({ project, onClose }) {
  const video = project.demoType === "video" && project.demoUrl;
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/30 p-3 backdrop-blur-[2px] sm:p-8" onClick={onClose}>
      <article
        className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#11151f]/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        aria-label={project.title}
      >
        {/* Title bar */}
        <header className="flex items-center gap-3 border-b border-white/10 bg-white/5 px-4 py-2.5">
          <div className="flex gap-1.5">
            <button onClick={onClose} aria-label="Close window" className="h-3 w-3 rounded-full bg-[#ff5f57] hover:brightness-110" />
            <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          </div>
          <h2 className="flex-1 truncate text-center text-sm font-medium text-slate-300">{project.title}</h2>
          <span className="w-12" />
        </header>
        <div className="overflow-y-auto p-5 sm:p-7">
          {video ? (
            <iframe
              src={project.demoUrl}
              title={`${project.title} demo`}
              className="aspect-video w-full rounded-lg border border-white/10 bg-black"
              allow="autoplay; fullscreen"
              allowFullScreen
            />
          ) : (
            <img src={project.img} alt="" className="w-full rounded-lg border border-white/10" />
          )}
          <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="font-display text-2xl font-bold text-white">{project.title}</h3>
            <span className="text-sm text-slate-400">{project.year}</span>
          </div>
          <p className="mt-2 text-slate-300">{project.description}</p>
          {project.why && <p className="mt-3 text-sm italic text-cyan-200/90">{project.why}</p>}
          <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-slate-300">
            {project.features.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            {project.tech.map((t) => (
              <span key={t} className="rounded-full border border-cyan-400/40 px-3 py-1 text-xs text-cyan-100">
                {t}
              </span>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            {project.github && (
              <a href={project.github} target="_blank" rel="noopener noreferrer"
                className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400">
                View code on GitHub
              </a>
            )}
            <Link to={`/projects/${project.slug}`}
              className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
              Full project page
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}

// The main monitor: a small desktop where each project is an app.
export default function ProjectsApp() {
  const [open, setOpen] = useState(null);
  const time = useClock();
  const project = projects.find((p) => p.slug === open);

  useEffect(() => {
    if (!open) return;
    // Esc closes the window first, before leaving the screen.
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        setOpen(null);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,#1b2a4a_0%,#0b1020_55%,#05070d_100%)] text-white">
      {/* Menu bar */}
      <div className="flex items-center gap-4 border-b border-white/10 bg-black/30 px-4 py-1.5 text-xs text-slate-300 backdrop-blur">
        <span className="font-display font-bold text-white">KSR OS</span>
        <span>Projects</span>
        <span className="ml-auto pr-40 sm:pr-44">{time}</span>
      </div>

      {/* Desktop */}
      <div className="flex-1 overflow-y-auto px-6 pb-10 pt-8 sm:px-12">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Projects</h1>
        <p className="mt-1 text-slate-400">Open a project to see what it does, how it was built, and the code.</p>
        <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
          {projects.map((p) => (
            <button
              key={p.slug}
              onClick={() => setOpen(p.slug)}
              className="group flex flex-col items-center gap-3 rounded-xl p-3 text-center transition hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"
            >
              <span className="aspect-square w-full overflow-hidden rounded-2xl border border-white/15 shadow-lg shadow-black/40 transition group-hover:scale-105">
                <img src={p.img} alt="" className="h-full w-full object-cover" />
              </span>
              <span className="text-sm font-medium leading-tight text-slate-100">{p.title.split(" (")[0]}</span>
              <span className="-mt-2 text-xs text-slate-500">{p.year}</span>
            </button>
          ))}
        </div>
      </div>

      {project && <ProjectWindow project={project} onClose={() => setOpen(null)} />}
    </div>
  );
}
