import milestones from "../data/timeline";

export default function Timeline() {
  return (
    <section className="section-3d text-white" id="timeline">
      <div className="glass mx-auto w-full max-w-xl p-8 sm:p-10">
        <p className="text-center text-xs font-medium uppercase tracking-[0.3em] text-cyan-300">Journey</p>
        <h2 className="section-title !mb-8 !mt-2">Milestones</h2>
        <ol className="relative space-y-6 border-l border-white/15 pl-6">
          {milestones.map((item) => (
            <li key={item.title} className="relative">
              <span className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full bg-cyan-300 ring-4 ring-cyan-300/15" />
              <div className="text-sm font-medium text-cyan-300">{item.date}</div>
              <div className="mt-0.5 text-lg font-semibold">{item.title}</div>
              <div className="text-slate-400">{item.org}</div>
              {item.desc && <div className="mt-1 text-sm text-slate-300">{item.desc}</div>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
