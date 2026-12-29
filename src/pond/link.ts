/**
 * Tiny shared store between the canvas engine and the React UI.
 *
 *   UI → engine : which project is hovered / selected, plus "pulse" requests
 *                 (a ripple that travels toward a project's pond marker)
 *   engine → UI : where the markers currently sit on screen (CSS px), so the
 *                 DOM hit areas line up with the pixels drawn in the pond
 */
import { useSyncExternalStore } from 'react';

/** A marker's hit box in viewport CSS px (x, y = centre). */
export interface MarkerBox { id: string; x: number; y: number; w: number; h: number }
export interface Rect { left: number; top: number; right: number; bottom: number }

export interface PondUIState {
  hovered: string | null;
  selected: string | null;
  markers: MarkerBox[];
}

let state: PondUIState = { hovered: null, selected: null, markers: [] };
const listeners = new Set<() => void>();
let pulseHandler: ((id: string, from?: Rect) => void) | null = null;

function set(patch: Partial<PondUIState>) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

export const pondLink = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  },

  /** Hover a project. `from` is the hovered element's rect: the ripple travels from it to the marker. */
  hover(id: string, from?: Rect) {
    if (id === state.hovered) return;
    set({ hovered: id });
    pulseHandler?.(id, from);
  },
  /** Clear the hover, but only if `id` still owns it. */
  unhover(id: string) {
    if (state.hovered === id) set({ hovered: null });
  },
  select(id: string | null) {
    if (id !== state.selected) set({ selected: id });
  },

  /* ---- engine side ---- */
  setMarkers(markers: MarkerBox[]) {
    if (JSON.stringify(markers) !== JSON.stringify(state.markers)) set({ markers });
  },
  onPulse(fn: (id: string, from?: Rect) => void) {
    pulseHandler = fn;
    return () => { if (pulseHandler === fn) pulseHandler = null; };
  },
};

export const usePondLink = (): PondUIState => useSyncExternalStore(pondLink.subscribe, pondLink.get, pondLink.get);
