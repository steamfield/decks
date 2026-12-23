/** Chooses a live track or a browser snapshot for a presented move. */
import { type DeckManifest, navDirection } from "@react-decks/core";
import { flushSync } from "react-dom";
import { createSlideModules, type DeckSource } from "../source";
import type { Apply, DeckState } from "../store/store";
import { interruptLive, startLive, stopLive } from "./live/host";
import { liveTransition } from "./live/registry";
import "./transition.css";
import { failedImports } from "./failed-imports";

let active: { transition?: ViewTransition; pending: boolean; owner: object } | undefined;
let held: { owner: object; to: DeckState } | undefined;
let forcedDirection: "forward" | "backward" | undefined;

/** Sets the direction the next presented move plays in, whatever the slide order. */
export function forceNextDirection(direction: "forward" | "backward" | undefined) {
  forcedDirection = direction;
}

/** Resolves the boundary or jump, including the classic fallback. */
export function transitionName(manifest: DeckManifest, from: DeckState, to: DeckState) {
  const distance = to.nav.slide - from.nav.slide;
  if (!distance)
    return from.nav.click !== to.nav.click && manifest.slides[to.nav.slide - 1]?.morphSteps
      ? "step"
      : undefined;
  const name =
    (Math.abs(distance) === 1
      ? manifest.slides[Math.min(from.nav.slide, to.nav.slide) - 1]?.transition
      : undefined) ??
    manifest.transition ??
    "carry";
  return name === "carry" &&
    (!liveTransition(name) || document.documentElement.dataset.deckMotionStyle === "classic")
    ? "fade"
    : name;
}

/** Reports pending modules and browser snapshots. Live tracks register a settle probe. */
export function transitionInFlight() {
  return active !== undefined || held !== undefined;
}

/** Discards callbacks and releases the presentation owned by this store. */
export function cancelPresentation(owner: object) {
  stopLive(owner);
  if (held?.owner === owner) held = undefined;
  if (active?.owner !== owner) return;
  active.transition?.skipTransition();
  active = undefined;
  clearTransition();
}

function clearTransition() {
  document.documentElement.style.removeProperty("--rd-backdrop");
  document.documentElement.removeAttribute("data-deck-transition");
  document.documentElement.removeAttribute("data-deck-nav");
}

function setBackdrop(html: HTMLElement) {
  let node = document.querySelector("[data-deck-active]");
  while (node) {
    const color = getComputedStyle(node).backgroundColor;
    if (color !== "rgba(0, 0, 0, 0)") {
      html.style.setProperty("--rd-backdrop", color);
      break;
    }
    node = node.parentElement;
  }
}

/** Captures the old DOM before committing the latest logical position. */
export function runTransition(apply: () => void, name: string, direction: string, owner: object) {
  const html = document.documentElement;
  const current: NonNullable<typeof active> = { pending: true, owner };
  active = current;
  if (name === "flip" || name === "cube") setBackdrop(html);
  html.setAttribute("data-deck-transition", name);
  html.setAttribute("data-deck-nav", direction);
  const transition = document.startViewTransition(() => {
    if (active !== current) return;
    current.pending = false;
    try {
      flushSync(apply);
    } catch (cause) {
      reportError(cause);
      throw cause;
    }
  });
  current.transition = transition;
  void transition.ready.catch(() => {
    // The browser rejects ready when a newer navigation skips this snapshot.
  });
  void transition.updateCallbackDone.catch(() => {
    // The browser can reject all three promises when a snapshot is skipped.
  });
  void transition.finished
    .catch(() => {
      // Skipping a transition rejects finished too; apply failures were reported above.
    })
    .then(() => {
      if (active !== current) return;
      active = undefined;
      clearTransition();
    });
}

/** Routes logical moves through loading, interruption and transition selection. */
export function createPresenter(source: DeckSource) {
  const modules = createSlideModules(source);
  let previous: DeckState | undefined;
  let requested: typeof forcedDirection;
  function present({ from, to }: { from: DeckState; to: DeckState }, apply: Apply) {
    const natural = navDirection(from.nav, to.nav);
    // Screen and aspect publications can refresh a queued move without changing its target.
    if (!previous || navDirection(previous.nav, to.nav) !== "none") requested = forcedDirection;
    previous = to;
    const direction = natural === "none" ? natural : (requested ?? natural);
    forcedDirection = undefined;
    route(from, to, apply, direction);
  }
  function route(
    from: DeckState,
    to: DeckState,
    apply: Apply,
    direction: "forward" | "backward" | "none",
  ) {
    if (from.leaving) {
      const instant = document.documentElement.dataset.deckMotion === "instant";
      if (to.view !== "play" || instant || transitionName(source.manifest, from, to) === "step") {
        stopLive(present, true);
      } else if (
        interruptLive(
          present,
          { from, to, apply, direction: direction === "none" ? "forward" : direction },
          () => route({ ...from, leaving: undefined }, to, apply, direction),
        )
      )
        return;
    }
    loadTarget(from, to, apply, direction);
  }
  function loadTarget(
    from: DeckState,
    to: DeckState,
    apply: Apply,
    direction: "forward" | "backward" | "none",
  ) {
    const target = source.manifest.slides[to.nav.slide - 1];
    const module = target && modules.get(target.id);
    if (
      from.view === "play" &&
      to.view === "play" &&
      direction !== "none" &&
      module &&
      !module.resolved
    ) {
      if (held?.owner !== present || navDirection(held.to.nav, to.nav) !== "none") {
        // Skipping alone still runs a pending snapshot callback with the latest logical state.
        cancelPresentation(present);
        const move = { owner: present, to };
        held = move;
        failedImports.delete(module);
        const loading = module.load();
        void loading.then(
          () => {
            if (held !== move) return;
            held = undefined;
            commit(from, to, apply, direction);
          },
          () => {
            if (held !== move) return;
            held = undefined;
            failedImports.set(module, loading);
            apply();
          },
        );
      }
      apply({ keepPosition: true });
      return;
    }
    if (held?.owner === present) held = undefined;
    commit(from, to, apply, direction);
  }

  function commit(
    from: DeckState,
    to: DeckState,
    apply: Apply,
    direction: "forward" | "backward" | "none",
  ) {
    const name = transitionName(source.manifest, from, to);
    const build = name && from.nav.slide !== to.nav.slide ? liveTransition(name) : undefined;
    const mustNotAnimate =
      (build && document.hidden) ||
      (!build && typeof document.startViewTransition !== "function") ||
      document.documentElement.getAttribute("data-deck-motion") === "instant" ||
      from.view !== "play" ||
      to.view !== "play" ||
      direction === "none" ||
      !name ||
      name === "cut";
    if (active?.pending && !mustNotAnimate) return;
    if (mustNotAnimate) {
      active?.transition?.skipTransition();
      apply();
      return;
    }
    if (build) {
      cancelPresentation(present);
      startLive(present, name, build, { from, to, direction, apply });
    } else runTransition(apply, name, direction, present);
  }
  return present;
}
