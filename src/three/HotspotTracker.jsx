import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SCREENS, hotspotEls, screenStore } from "./screens";
import { scrollStore } from "./scrollStore";

const MAX_DISTANCE = 7.5; // metres: only offer screens the camera is near
const COMPACT_DISTANCE = 3.2; // farther than this, show just a dot

// Places each screen's "click to enter" button over the screen on the page.
// A button shows only while its screen is close, in view and facing the
// camera, not under the section's text panel, and never while the visitor
// is already inside a screen.
export default function HotspotTracker() {
  const screens = useMemo(
    () =>
      SCREENS.map((s) => ({
        id: s.id,
        c: new THREE.Vector3(...s.center),
        n: new THREE.Vector3(...s.normal).normalize(),
      })),
    []
  );
  const v = useMemo(() => new THREE.Vector3(), []);
  const toCam = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera, size }) => {
    const inside = screenStore.get().focus !== null;
    for (const s of screens) {
      const el = hotspotEls[s.id];
      if (!el) continue;
      toCam.copy(camera.position).sub(s.c);
      const dist = toCam.length();
      const facing = toCam.dot(s.n) / dist > 0.25;
      v.copy(s.c).project(camera);
      const onScreen = v.z < 1 && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.85;
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      const { frame } = scrollStore;
      const underPanel = (frame > 0.3 && x < size.width * 0.52) || (frame < -0.3 && x > size.width * 0.48);
      const show = !inside && facing && onScreen && !underPanel && dist < MAX_DISTANCE;
      el.dataset.compact = String(dist > COMPACT_DISTANCE);
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      if (el.dataset.show !== String(show)) {
        el.dataset.show = String(show);
        el.style.opacity = show ? "1" : "0";
        el.style.pointerEvents = show ? "auto" : "none";
        el.tabIndex = show ? 0 : -1;
      }
    }
  });
  return null;
}
