import { duration, ease, type gsap } from "@react-decks/motion";
import { theme } from "../theme/theme";

/**
 * Slides in a plane the template's stylesheet draws for the planes look. The stylesheet moves the
 * plane off the edge it belongs to by `var(--plane)`, 1 when away and 0 (the default) at rest. The
 * classic look draws no planes, so its timelines are left alone.
 */
export function slidePlane(
  tl: gsap.core.Timeline,
  target: Element | null,
  at: number,
  name: "--plane" | "--plane-2" = "--plane",
): void {
  if (theme().look !== "planes") return;
  tl.fromTo(target, { [name]: 1 }, { [name]: 0, duration: duration.slow, ease: ease.heavy }, at);
}
