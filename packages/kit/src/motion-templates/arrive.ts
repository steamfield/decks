/** How a template tells the deck's theme that it is entering. */
import { duration, ease, type gsap } from "@react-decks/motion";

/**
 * Runs `--deck-arrive` on `target` from 1 (away) to 0 (in place) as a template enters, for the
 * theme's stylesheet to bring its own surfaces in by. Only a slide of a deck that names a theme
 * reads it, so on any other slide this leaves the timeline alone.
 *
 * @param at - Where on the timeline it starts, in seconds.
 * @param name - `--deck-arrive-late` is for a second surface that follows the first.
 * @param seconds - How long it runs.
 */
export function arrive(
  tl: gsap.core.Timeline,
  target: Element | null,
  at: number,
  name: "--deck-arrive" | "--deck-arrive-late" = "--deck-arrive",
  seconds: number = duration.slow,
): void {
  if (!target?.closest("[data-deck-themed]")) return;
  tl.fromTo(target, { [name]: 1 }, { [name]: 0, duration: seconds, ease: ease.heavy }, at);
}
