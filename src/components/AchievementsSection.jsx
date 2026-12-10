import achievements from "../data/achievements";

export default function AchievementsSection() {
  return (
    <section className="section-3d" id="achievements">
      <div className="glass mx-auto w-full max-w-xl p-8 sm:p-10">
        <p className="text-center text-xs font-medium uppercase tracking-[0.3em] text-cyan-300">Recognition</p>
        <h2 className="section-title !mb-8 !mt-2">Achievements</h2>
        <ul className="space-y-4">
          {achievements.map((a) => (
            <li key={a.title} className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-lg font-semibold text-white">{a.title}</h3>
                <span className="text-sm text-cyan-300">{a.date}</span>
              </div>
              <p className="mt-1.5 text-sm text-slate-300">{a.description}</p>
              <div className="mt-3 flex items-center gap-3">
                <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-xs text-slate-400">{a.type}</span>
                {a.proof && (
                  <a href={a.proof} target="_blank" rel="noopener noreferrer" className="text-sm text-cyan-300 hover:underline">
                    View proof
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
