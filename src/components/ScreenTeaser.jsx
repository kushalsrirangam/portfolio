import { openScreen } from "../office/screens";

// A page section whose content lives on one of the office screens: a short
// line and a button that takes the visitor inside that screen. Keeps each
// piece of information in one place instead of repeating it on the page.
export default function ScreenTeaser({ id, title, where, text, screen, cta }) {
  return (
    <section className="section-3d" id={id}>
      <div className="glass mx-auto w-full max-w-xl p-8 text-center sm:p-10">
        <p className="text-xs font-medium uppercase tracking-[0.3em] text-cyan-300">{where}</p>
        <h2 className="section-title !mb-4 !mt-2">{title}</h2>
        <p className="text-lg text-slate-300">{text}</p>
        <button
          onClick={() => openScreen(screen)}
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-cyan-400 px-6 py-3 font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
        >
          {cta} <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}
