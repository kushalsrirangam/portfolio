import { useSyncExternalStore } from "react";

// The screens in the office you can click to go "inside". Positions are
// the centre of each screen surface in world space (metres), `normal` is the
// direction it faces, `w`/`h` its size. Keep in step with
// src/three/office/Workstation.jsx and Areas.jsx.
export const SCREENS = [
  {
    id: "projects",
    label: "Projects",
    hint: "Open the computer",
    center: [0.12, 1.13, -3.489],
    normal: [0, 0, 1],
    w: 0.7,
    h: 0.4,
  },
  {
    id: "terminal",
    label: "Terminal",
    hint: "Open the terminal",
    // side monitor, turned 0.38 rad toward the desk
    center: [-0.616, 1.13, -3.41],
    normal: [Math.sin(0.38), 0, Math.cos(0.38)],
    w: 0.6,
    h: 0.34,
  },
  {
    id: "mail",
    label: "Mail",
    hint: "Open the laptop",
    // classic_laptop screen: placed at (0.66, 0.75, -3.3), rotY -0.45, scale 0.55
    center: [0.708, 0.932, -3.399],
    normal: [Math.sin(-0.45), 0, Math.cos(-0.45)],
    w: 0.246,
    h: 0.202,
  },
  {
    id: "presentation",
    label: "Presentation",
    hint: "Watch the presentation",
    // 65" TV on the meeting-room wall, facing into the room
    center: [5.944, 1.45, -2.2],
    normal: [-1, 0, 0],
    w: 1.44,
    h: 0.81,
  },
];

// The "click to enter" buttons, by screen id. HotspotTracker (inside the 3D
// canvas) moves them over their screens every frame.
export const hotspotEls = {};

// Which screen the visitor is inside. `arrived` turns true once the camera
// has finished flying in, which is when the screen's app appears. `ready`
// is set by the camera on its first frame; until then (or if the 3D office
// cannot run at all) screens open straight away, without the flight.
let state = { focus: null, arrived: false, ready: false };
const listeners = new Set();

export const screenStore = {
  get: () => state,
  set(patch) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useScreenState() {
  return useSyncExternalStore(screenStore.subscribe, screenStore.get);
}

export function openScreen(id) {
  screenStore.set({ focus: id, arrived: !state.ready });
}

export function closeScreen() {
  screenStore.set({ focus: null, arrived: false });
}
