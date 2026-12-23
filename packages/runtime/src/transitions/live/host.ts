/// <reference types="vite/client" />
/** Owns the two mounted slides and the lifetime of a deck's track. */
import { flushSync } from "react-dom";
import { registerSettleProbe } from "../../settle/settle";
import type { Apply, DeckState } from "../../store/store";
import { playClock } from "./clock";
import type { BuildTransition, SlideChange, Track } from "./registry";
import { measureScenes, paintGrounds, styleJournal } from "./scene";

type Move = { from: DeckState; to: DeckState; apply: Apply; direction: SlideChange["direction"] };
let current:
  | {
      owner: object;
      stop: (keepPosition?: boolean) => void;
      interrupt: (move: Move, resume: () => void) => void;
    }
  | undefined;

/** Ends a change without starting another one on stale measurements. */
export function stopLive(owner: object, keepPosition = false) {
  if (current?.owner === owner) current.stop(keepPosition);
}

/** Routes another input to the existing track when it still owns this presentation. */
export function interruptLive(owner: object, move: Move, resume: () => void) {
  if (current?.owner !== owner) return false;
  current.interrupt(move, resume);
  return true;
}

function blurLeaving() {
  const focused = document.activeElement;
  if (
    (focused instanceof HTMLElement || focused instanceof SVGElement) &&
    focused.closest("[data-deck-active]")
  )
    focused.blur();
}

function root(no: number) {
  const el = document.querySelector<HTMLElement>(`#deck-frame > [data-deck-slide="${no}"]`);
  return el?.hidden ? null : el;
}

function watch(stop: () => void) {
  const release = registerSettleProbe(() => true, "slide change");
  const observer = new MutationObserver(() => {
    if (document.documentElement.dataset.deckMotion === "instant") stop();
  });
  observer.observe(document.documentElement, { attributeFilter: ["data-deck-motion"] });
  const visibility = () => {
    if (document.hidden) stop();
  };
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("resize", stop);
  import.meta.hot?.on("vite:beforeUpdate", stop);
  return () => {
    release();
    observer.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("resize", stop);
    import.meta.hot?.off("vite:beforeUpdate", stop);
  };
}

/** Starts a live change synchronously so the browser cannot paint the unpositioned target. */
export function startLive(
  owner: object,
  name: string,
  build: BuildTransition,
  { from, to, apply, direction }: Move,
) {
  const html = document.documentElement;
  const styles = styleJournal();
  const transitions = styleJournal();
  let track: Track | undefined;
  let clock: ReturnType<typeof playClock> | undefined;
  let scenes: ReturnType<typeof measureScenes> | undefined;
  let queued: (() => void) | undefined;
  let reversed = false;
  let fade = false;
  let disposed = false;
  const unwatch = watch(() => stop());
  current = { owner, stop, interrupt };
  html.dataset.deckLive = "";
  html.dataset.deckTransition = name;
  html.dataset.deckNav = direction;
  try {
    prepare();
  } catch (error) {
    reportError(error);
    if (disposed) release();
    else finish();
  }

  function prepare() {
    blurLeaving();
    flushSync(() => apply({ leaving: from.nav }));
    // React cannot flush a move dispatched by an effect until that commit returns.
    const old = root(from.nav.slide);
    const arriving = root(to.nav.slide);
    if (disposed || !old || !arriving) return finish();
    scenes = measureScenes(old, arriving);
    for (const scene of [scenes.from.scene, scenes.to.scene]) {
      for (const piece of scene.pieces) suspend(piece.el);
    }
    for (const pair of scenes.shared.values()) {
      suspend(pair.from.el);
      suspend(pair.to.el);
    }
    for (const el of [...scenes.from.layers, ...scenes.to.layers]) suspend(el);
    fade = paintGrounds(scenes, styles.restore);
    track = build({
      from: scenes.from.scene,
      to: scenes.to.scene,
      shared: scenes.shared,
      direction,
      budgetMs: direction === "forward" ? 1500 : 300,
      restore: styles.restore,
    });
    // The deck's own code can end the change while it builds, before there is a track to dispose.
    if (disposed) return release();
    const duration = track.durationMs;
    if (!Number.isFinite(duration) || duration <= 0)
      throw new Error(
        `Transition "${name}" durationMs must be finite and positive, received ${duration}`,
      );
    if (duration > 5000)
      console.warn(
        `Transition "${name}" duration ${duration} ms exceeds 5000 ms. Cutting off at 5000 ms.`,
      );
    clock = playClock(Math.min(duration, 5000), seek, finish);
    if (reversed) clock.reverse();
    if (queued) clock.hurry();
    seek(0);
  }

  function suspend(el: HTMLElement | SVGElement) {
    transitions.restore(el, [
      "transition-property",
      "transition-duration",
      "transition-delay",
      "transition-timing-function",
      "transition-behavior",
    ]);
    el.style.setProperty("transition", "none", "important");
  }

  function interrupt({ from, to, direction }: Move, resume: () => void) {
    const leaving = from.leaving;
    if (!leaving) return;
    if (disposed) {
      queued = resume;
      return;
    }
    if (to.nav.slide === from.nav.slide) {
      queued = undefined;
      apply({ leaving });
    } else if (to.nav.slide === leaving.slide && to.nav.click === leaving.click) {
      queued = undefined;
      blurLeaving();
      if (html.hasAttribute("data-deck-transition")) html.dataset.deckNav = direction;
      flushSync(() => apply({ leaving: from.nav }));
      reversed = !reversed;
      clock?.reverse();
    } else {
      if (!queued) clock?.hurry();
      queued = resume;
      apply({ keepPosition: true, leaving });
    }
  }
  function releaseEntrance() {
    delete html.dataset.deckTransition;
    delete html.dataset.deckNav;
  }
  function seek(ms: number) {
    if (!track || !scenes || disposed) return;
    try {
      if (fade)
        scenes.from.scene.ground.style.opacity = String(
          Math.max(0, 1 - (3 * ms) / track.durationMs),
        );
      track.seek(ms);
      if (!disposed && ms >= (track.entranceAtMs ?? track.durationMs)) releaseEntrance();
    } catch (error) {
      reportError(error);
      finish();
    }
  }
  function stop(keepPosition = false) {
    queued = undefined;
    finish(keepPosition);
  }
  function release() {
    try {
      track?.dispose();
    } catch (error) {
      reportError(error);
    }
    styles.reset();
  }
  function finish(keepPosition = false) {
    if (disposed) return;
    disposed = true;
    clock?.cancel();
    unwatch();
    release();
    // Commit the restored poses before re-enabling the deck's CSS transitions.
    if (scenes) scenes.to.scene.root.getBoundingClientRect();
    transitions.reset();
    scenes?.from.scene.ground.remove();
    scenes?.to.scene.ground.remove();
    releaseEntrance();
    delete html.dataset.deckLive;
    current = undefined;
    if (queued) {
      flushSync(() => apply({ keepPosition: true }));
      queued();
    } else apply({ keepPosition });
  }
}
