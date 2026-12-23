/** The deck's motion mode as React state, for components that run their own animation loop. */
import { useSyncExternalStore } from "react";
import { motionMode } from "./tokens";

function subscribe(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributeFilter: ["data-deck-motion"] });
  return () => observer.disconnect();
}

/**
 * `"live"` while motion plays, `"instant"` when the end pose should show at once. The component
 * renders again when it changes, unlike `motionMode()`, which reads it once.
 */
export function useMotionMode(): "live" | "instant" {
  return useSyncExternalStore(subscribe, motionMode, () => "instant");
}
