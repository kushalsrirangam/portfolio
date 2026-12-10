import { useSyncExternalStore } from "react";

// The screens in the office you can click to go "inside". Where each one
// appears in each rendered shot comes from tools/render (layout-*.json).
export const SCREENS = [
  { id: "projects", label: "Projects", hint: "Open the computer" },
  { id: "terminal", label: "Terminal", hint: "Open the terminal" },
  { id: "mail", label: "Mail", hint: "Open the laptop" },
  { id: "presentation", label: "Presentation", hint: "Watch the presentation" },
];

// Which screen the visitor is inside. `arrived` turns true once the zoom
// into the screen has finished, which is when the screen's app appears.
// `ready` is set once the office backdrop is on the page; until then (or if
// it cannot show) screens open straight away, without the zoom.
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
