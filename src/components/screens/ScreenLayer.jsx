import { useEffect } from "react";
import { SCREENS, closeScreen, useScreenState } from "../../office/screens";
import ProjectsApp from "./ProjectsApp";
import TerminalApp from "./TerminalApp";
import PresentationApp from "./PresentationApp";
import MailApp from "./MailApp";

const APPS = {
  projects: ProjectsApp,
  terminal: TerminalApp,
  presentation: PresentationApp,
  mail: MailApp,
};

// Used by tools/render/capture-screens.mjs: ?screen-only=<id> shows just
// that screen's app, so it can be photographed onto the screen in the
// rendered office.
export function ScreenOnly({ id }) {
  const App = APPS[id];
  return <div className="fixed inset-0">{App ? <App /> : null}</div>;
}

// The full-screen app of the office screen the visitor went into (the
// markers and the zoom live in src/office/Backdrop.jsx).
export default function ScreenLayer() {
  const { focus, arrived } = useScreenState();

  // While inside: fade the page out, stop it scrolling, Esc to leave.
  useEffect(() => {
    if (!focus) return;
    document.body.dataset.inside = "true";
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") closeScreen();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      delete document.body.dataset.inside;
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [focus]);

  const App = focus && APPS[focus];
  const screen = SCREENS.find((s) => s.id === focus);

  return (
    <>
      {/* The screen's app, once the zoom has finished */}
      {focus && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={screen?.label}
          className={`fixed inset-0 z-50 transition-opacity duration-500 ${
            arrived ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          {arrived && App && <App />}
          <button
            onClick={closeScreen}
            className="fixed right-4 top-4 z-[60] flex items-center gap-2 rounded-full border border-white/20 bg-black/60 px-4 py-2 text-sm font-medium text-white backdrop-blur-md transition hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"
          >
            <span aria-hidden="true">←</span> Back to office
            <kbd className="ml-1 rounded border border-white/25 px-1.5 text-[11px] text-white/70">Esc</kbd>
          </button>
        </div>
      )}
    </>
  );
}
