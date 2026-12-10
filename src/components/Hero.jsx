import contact from "../data/contact";

export default function Hero() {
  return (
    <section id="home" className="relative flex min-h-screen w-full flex-col items-center justify-center px-4 text-center">
      {/* Darkens the left of the photo so the text reads. */}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#0b0d12]/85 via-[#0b0d12]/45 to-transparent" />
      <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-black/40 px-4 py-1.5 font-display text-sm text-emerald-300 backdrop-blur">
        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
        Open to opportunities
      </span>
      <h1 className="mb-4 font-display text-5xl font-bold leading-[1.05] tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.8)] md:text-7xl">
        Kushal
        <br />
        <span className="bg-gradient-to-r from-cyan-300 to-sky-500 bg-clip-text text-transparent">Sri Rangam</span>
      </h1>
      <p className="mt-2 text-xl font-medium text-slate-200 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] md:text-2xl">
        {contact.title}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a href={contact.resume} download
          className="rounded-full bg-cyan-400 px-6 py-3 font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-300">
          Download resume
        </a>
        <a href="#about"
          className="rounded-full border border-white/25 bg-black/30 px-6 py-3 font-semibold text-white backdrop-blur transition hover:bg-black/50">
          Take the office tour
        </a>
      </div>
    </section>
  );
}
