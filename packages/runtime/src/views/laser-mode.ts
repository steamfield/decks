/**
 * Whether this window is in laser mode, which `l` toggles. The mode belongs to the window, not
 * the talk: it is never synced, and a reload starts with it off.
 */
import { useSyncExternalStore } from "react";

let laserOn = false;
const listeners = new Set<() => void>();

/** Turns laser mode on or off in this window. */
export function toggleLaser(): void {
  laserOn = !laserOn;
  for (const listener of [...listeners]) listener();
}

/** Whether laser mode is on in this window; re-renders the caller when it changes. */
export function useLaserMode(): boolean {
  return useSyncExternalStore(subscribe, () => laserOn);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
