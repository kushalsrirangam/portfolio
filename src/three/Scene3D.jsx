import { Component, Suspense, lazy, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, N8AO, Vignette } from "@react-three/postprocessing";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import Office from "./office/Office";
import Workstation from "./office/Workstation";
import { JourneyWall, MeetingArea, AwardsShelf } from "./office/Areas";
import BakedOffice from "./office/BakedOffice";
import { MODELS, BAKE_EXPORT } from "./office/shared";
import { scrollStore, startTracking } from "./scrollStore";
import { SCREENS, screenStore } from "./screens";
import HotspotTracker from "./HotspotTracker";

const BG = "#0b0d12";

// ?bake-export: hand the live-lit office to tools/bake/export-office.mjs.
const BakeExport = lazy(() => import("./office/BakeExport"));

// Start fetching the furniture as soon as this file loads.
MODELS.forEach((m) => useGLTF.preload(`/models/${m}.glb`));

// One camera shot per page section, in page order.
// `frame` slides the shot sideways on wide screens so the subject sits beside
// the section's text panel: +1 = subject on the right, -1 = on the left.
const SHOTS = [
  { pos: [3.4, 1.75, 2.6], target: [-0.4, 1.05, -3.0], frame: 0.5 }, // hero: the office and the desk
  { pos: [0.2, 1.32, -2.2], target: [-0.62, 1.1, -3.42], frame: -0.9 }, // about: profile on the side screen
  { pos: [-2.6, 1.6, -1.0], target: [-6, 1.6, -1.0], frame: -0.85 }, // timeline: journey wall
  { pos: [0.5, 1.3, -2.55], target: [0.12, 1.1, -3.5], frame: 0.9 }, // projects: main monitor
  { pos: [2.3, 1.55, -2.2], target: [6, 1.4, -2.2], frame: 0.9 }, // skills: meeting room TV
  { pos: [3.0, 1.5, 1.0], target: [6, 1.3, 1.0], frame: 0.9 }, // achievements: awards shelf
  { pos: [1.4, 1.75, 5.6], target: [-4.0, 0.8, 2.4], frame: -0.85 }, // contact: the whole office
];
const LAST = SHOTS.length - 1;

const smooth = (x) => x * x * (3 - 2 * x);

// Moves the camera between shots as the page scrolls, and flies it into a
// screen when the visitor clicks one (see ./screens.js).
function CameraRig() {
  const current = useRef(0);
  const target = useRef(new THREE.Vector3());
  const tmp = useRef(new THREE.Vector3());
  const look = useRef(new THREE.Vector3());
  const pathPos = useRef(new THREE.Vector3());
  const focusPos = useRef(new THREE.Vector3());
  const blend = useRef(0); // 0 = following the scroll, 1 = inside a screen
  const lastFocus = useRef(null); // keeps the exit flight aimed at the same screen
  const path = useMemo(
    () => new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.pos)), false, "centripetal"),
    []
  );
  const targets = useMemo(() => SHOTS.map((s) => new THREE.Vector3(...s.target)), []);
  const screens = useMemo(
    () =>
      Object.fromEntries(
        SCREENS.map((s) => [
          s.id,
          { ...s, c: new THREE.Vector3(...s.center), n: new THREE.Vector3(...s.normal).normalize() },
        ])
      ),
    []
  );

  useFrame((state, dt) => {
    const cam = state.camera;
    const step = Math.min(dt, 0.1);
    const { focus, arrived, ready } = screenStore.get();
    if (!ready) screenStore.set({ ready: true });

    const k = 1 - Math.exp(-step * 3.5);
    current.current += (scrollStore.station - current.current) * k;
    const s = THREE.MathUtils.clamp(current.current, 0, LAST);
    const i = Math.min(Math.floor(s), LAST - 1);
    const f = smooth(s - i);

    // Where the scroll path puts the camera: a smooth curve through the
    // shots, aiming at a blend of their subjects.
    path.getPoint(s / LAST, pathPos.current);
    tmp.current.lerpVectors(targets[i], targets[i + 1], f);

    // Portrait screens see less of the room, so back the camera away from
    // its subject to keep the same things in shot.
    const { width, height } = state.size;
    const aspect = width / height;
    if (aspect < 1) {
      const pull = 1 + (1 - aspect) * 0.9;
      pathPos.current.sub(tmp.current).multiplyScalar(pull).add(tmp.current);
    }
    target.current.lerp(tmp.current, 0.25);

    // Fly into (or back out of) a screen.
    if (focus) lastFocus.current = focus;
    const goal = focus ? 1 : 0;
    blend.current += (goal - blend.current) * (1 - Math.exp(-step * 2.4));
    if (Math.abs(goal - blend.current) < 0.002) blend.current = goal;
    const b = smooth(blend.current);
    const scr = lastFocus.current && screens[lastFocus.current];

    const { x: px, y: py } = scrollStore.pointer;
    cam.position.copy(pathPos.current);
    cam.position.x += px * 0.12 * (1 - b);
    cam.position.y += py * 0.08 * (1 - b);
    look.current.copy(target.current);
    if (scr && b > 0) {
      // Square-on to the screen, just close enough for it to fill the view.
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
      const d = Math.max(scr.h / 2 / tanHalf, scr.w / 2 / (tanHalf * aspect)) * 0.98;
      focusPos.current.copy(scr.c).addScaledVector(scr.n, d);
      cam.position.lerp(focusPos.current, b);
      look.current.lerp(scr.c, b);
    }
    cam.lookAt(look.current);

    // Slide the framing so the subject sits beside the text panel (not
    // while inside a screen, which should fill the view).
    const frame = THREE.MathUtils.lerp(SHOTS[i].frame, SHOTS[i + 1].frame, f);
    const shift = aspect > 1.15 ? -frame * width * 0.22 * (1 - b) : 0;
    scrollStore.frame = aspect > 1.15 ? frame * (1 - b) : 0;
    cam.setViewOffset(width, height, shift, 0, width, height);
    cam.updateProjectionMatrix();

    if (focus && !arrived && blend.current > 0.96) screenStore.set({ arrived: true });
    if (!focus && blend.current === 0) lastFocus.current = null;
  });
  return null;
}

// If WebGL is unavailable or the scene crashes, keep the page usable: the
// sections still render over the plain dark background.
class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function Scene3D() {
  useEffect(() => startTracking(), []);
  const root = useRef();
  const mobile = typeof window !== "undefined" && window.innerWidth < 768;

  return (
    <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
      <SceneBoundary>
        <Canvas
          dpr={[1, mobile ? 1.25 : 1.75]}
          camera={{ fov: 45, near: 0.03, far: 200, position: SHOTS[0].pos }}
          gl={{ antialias: !mobile, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        >
          <Suspense fallback={null}>
            <group ref={root} name="office-root">
              <Office />
              <Workstation />
              <JourneyWall />
              <MeetingArea />
              <AwardsShelf />
            </group>
            {BAKE_EXPORT ? <BakeExport root={root} /> : <BakedOffice root={root} />}
          </Suspense>
          <CameraRig />
          <HotspotTracker />
          {/* Ambient occlusion (soft contact darkening) and a gentle glow on
              light sources. Skipped on phones to keep them smooth. */}
          {!mobile && (
            <EffectComposer multisampling={0}>
              <N8AO aoRadius={0.6} intensity={2.2} distanceFalloff={0.6} halfRes />
              <Bloom mipmapBlur intensity={0.35} luminanceThreshold={1.0} luminanceSmoothing={0.2} />
              <Vignette offset={0.35} darkness={0.45} />
            </EffectComposer>
          )}
        </Canvas>
      </SceneBoundary>
    </div>
  );
}
