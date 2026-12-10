import { useEffect, useRef, useState } from "react";
import { SECTION_IDS, scrollStore, startTracking } from "./scrollStore";
import { SCREENS, openScreen, screenStore, useScreenState } from "./screens";
import layoutDesktop from "./layout-desktop.json";
import layoutMobile from "./layout-mobile.json";

// The rendered office (tools/render): one photoreal shot per page section,
// crossfading as the page scrolls. Clickable markers sit on the screens in
// each shot, and opening a screen zooms the photo into it before its app
// appears on top.
const SIZES = { desktop: [1920, 1080], mobile: [1080, 1920] };
// Which side each section's text panel sits on (wide screens): markers there
// would land under the panel, so they are hidden.
const PANEL_SIDE = {
  home: "left", about: "right", timeline: "right", projects: "left",
  skills: "left", achievements: "left", contact: "right",
};
const ZOOM_MS = 1100;

function useFormat() {
  const pick = () => (window.innerWidth / window.innerHeight < 1 ? "mobile" : "desktop");
  const [format, setFormat] = useState(pick);
  useEffect(() => {
    const onResize = () => setFormat(pick());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return format;
}

// Where a point of the photo (0..1) lands on screen, with the photo
// covering the viewport like object-fit: cover.
function toScreen(format, nx, ny) {
  const [iw, ih] = SIZES[format];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scale = Math.max(vw / iw, vh / ih);
  return [(vw - iw * scale) / 2 + nx * iw * scale, (vh - ih * scale) / 2 + ny * ih * scale];
}

export default function Backdrop() {
  const format = useFormat();
  const layout = format === "mobile" ? layoutMobile : layoutDesktop;
  const images = useRef([]);
  const stage = useRef();
  const markers = useRef({});
  const { focus } = useScreenState();

  useEffect(() => startTracking(), []);
  useEffect(() => {
    screenStore.set({ ready: true });
    return () => screenStore.set({ ready: false });
  }, []);

  // Crossfade the shots and place the markers, every frame.
  useEffect(() => {
    let raf;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      const s = scrollStore.station;
      images.current.forEach((el, i) => {
        if (!el) return;
        const near = Math.max(0, 1 - Math.abs(s - i));
        el.style.opacity = String(near);
        // A slow push-in while a section is on screen gives the still depth.
        if (!reduce) el.style.transform = `scale(${1.06 - 0.06 * near})`;
      });
      const shot = Math.round(s);
      const settled = Math.abs(s - shot) < 0.12 && screenStore.get().focus === null;
      const spots = layout[SECTION_IDS[shot]] || {};
      const panel = window.innerWidth >= 1024 ? PANEL_SIDE[SECTION_IDS[shot]] : null;
      for (const { id } of SCREENS) {
        const el = markers.current[id];
        if (!el) continue;
        const spot = spots[id];
        let show = settled && !!spot;
        if (spot) {
          const [x, y] = toScreen(format, spot.x, spot.y);
          el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
          const half = window.innerWidth / 2;
          if ((panel === "left" && x < half) || (panel === "right" && x > half)) show = false;
          // Small, far-away screens get just a dot; the label shows on hover.
          el.dataset.compact = String(spot.box[2] - spot.box[0] < 0.12);
        }
        if (el.dataset.show !== String(show)) {
          el.dataset.show = String(show);
          el.style.opacity = show ? "1" : "0";
          el.style.pointerEvents = show ? "auto" : "none";
          el.tabIndex = show ? 0 : -1;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [format, layout]);

  // Zoom into the chosen screen, then let its app appear; zoom back out on
  // leaving.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    if (!focus) {
      el.style.transform = "";
      return;
    }
    if (screenStore.get().arrived) return;
    const shot = SECTION_IDS[Math.round(scrollStore.station)];
    const box = layout[shot]?.[focus]?.box;
    if (!box) {
      const t = setTimeout(() => screenStore.set({ arrived: true }), 200);
      return () => clearTimeout(t);
    }
    const [x0, y0] = toScreen(format, box[0], box[1]);
    const [x1, y1] = toScreen(format, box[2], box[3]);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = Math.max(vw / (x1 - x0), vh / (y1 - y0));
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    el.style.transform = `translate(${vw / 2 - cx * scale}px, ${vh / 2 - cy * scale}px) scale(${scale})`;
    const t = setTimeout(() => screenStore.set({ arrived: true }), ZOOM_MS * 0.85);
    return () => clearTimeout(t);
  }, [focus, format, layout]);

  return (
    <>
      <div className="fixed inset-0 z-0 overflow-hidden bg-[#0b0d12]" aria-hidden="true">
        <div
          ref={stage}
          className="absolute inset-0 origin-top-left"
          style={{ transition: `transform ${ZOOM_MS}ms cubic-bezier(0.65, 0, 0.25, 1)` }}
        >
          {SECTION_IDS.map((id, i) => (
            <img
              key={`${format}-${id}`}
              ref={(el) => {
                images.current[i] = el;
              }}
              src={`/renders/${id}-${format}.webp`}
              alt=""
              fetchPriority={i === 0 ? "high" : "auto"}
              className="absolute inset-0 h-full w-full object-cover will-change-[opacity,transform]"
              style={{ opacity: i === 0 ? 1 : 0 }}
            />
          ))}
        </div>
      </div>

      {/* "Click to enter" markers over the screens in the current shot */}
      <div className="pointer-events-none fixed inset-0 z-30" aria-label="Screens in the office">
        {SCREENS.map((s) => (
          <button
            key={s.id}
            ref={(el) => {
              if (el) markers.current[s.id] = el;
              else delete markers.current[s.id];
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
    </>
  );
}
