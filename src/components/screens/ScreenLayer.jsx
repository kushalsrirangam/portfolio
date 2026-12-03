import { useEffect } from "react";
import { SCREENS, hotspotEls, openScreen, closeScreen, useScreenState } from "../../three/screens";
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

// Everything on the page for going "inside" the office's screens: the
// glowing buttons over each screen, and the full-screen app once the camera
// has flown in.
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
      {/* "Click to enter" buttons, moved over their screens by HotspotTracker */}
      <div className="pointer-events-none fixed inset-0 z-30" aria-label="Screens in the office">
        {SCREENS.map((s) => (
          <button
            key={s.id}
            ref={(el) => {
              if (el) hotspotEls[s.id] = el;
              else delete hotspotEls[s.id];
            }}
            data-show="false"
            tabIndex={-1}
            onClick={() => openScreen(s.id)}
            className="hotspot group absolute left-0 top-0 flex items-center gap-2 rounded-full border border-white/30 bg-black/55 py-1.5 pl-1.5 pr-3.5 text-sm font-medium text-white opacity-0 shadow-lg backdrop-blur-md transition-opacity duration-300 hover:border-cyan-300 hover:bg-black/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"
            style={{ pointerEvents: "none" }}
            aria-label={`${s.hint}: ${s.label}`}
          >
            <span className="relative flex h-6 w-6 items-center justify-center">
              <span className="absolute inset-0 animate-ping rounded-full bg-cyan-400/50" />
              <span className="relative h-3 w-3 rounded-full bg-cyan-300" />
            </span>
            <span className="hotspot-label whitespace-nowrap">{s.hint}</span>
          </button>
        ))}
      </div>

      {/* The screen's app, once the camera is inside */}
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
