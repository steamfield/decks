import {
  clampNav,
  createSyncSession,
  type DeckManifest,
  type DeckSignal,
  type DeckView,
  formatHash,
  type NavAction,
  type NavState,
  navigate,
  parseLocation,
  type SyncStamp,
  type SyncState,
  type Transport,
} from "@react-decks/core";
import { createStore } from "zustand/vanilla";
import { cancelPresentation } from "../transitions/transition";

/** The colour a blank audience screen shows; undefined shows the slide. */
type Screen = DeckState["screen"];
const SCREENS: readonly Screen[] = ["black", "white", undefined];

/**
 * Relative presses (arrows, Space, Page keys, a remote's Next and Previous). While the screen
 * is blank, one of these only shows the slide again, so a presenter never skips by accident.
 */
const STEP_ACTIONS: ReadonlySet<NavAction["type"]> = new Set([
  "next",
  "prev",
  "nextSlide",
  "prevSlide",
]);

/** Options for committing a logical move to the play surface. */
export type Apply = (options?: { keepPosition?: boolean; leaving?: NavState }) => void;

export interface DeckState {
  /** Position pinned on the departing play slide. */
  readonly leaving?: NavState;
  readonly syncStamp: SyncStamp;
  readonly nav: NavState;
  readonly view: DeckView;
  readonly embedded: boolean;
  readonly bridge: boolean;
  readonly audienceAspect?: number;
  /** The audience screen is blanked to this colour; undefined shows the slide. */
  readonly screen?: "black" | "white";
}

export interface DeckStore {
  getState(): DeckState;
  subscribe(listener: () => void): () => void;
  dispatch(action: NavAction): void;
  setView(view: DeckView, nav?: NavState): void;
  /**
   * Blanks every audience window to `screen`, or shows the slide again with null.
   *
   * @throws {Error} When `screen` is not "black", "white" or null.
   */
  setScreen(screen: "black" | "white" | null): void;
  /** Sends a momentary signal (laser, video) to the deck's other windows. */
  signal(signal: DeckSignal): void;
  /** Calls `listener` with each signal another window sends; returns an unsubscribe function. */
  onSignal(listener: (signal: DeckSignal) => void): () => void;
  destroy(): void;
}

export function createDeckStore(
  manifest: DeckManifest,
  options?: {
    transport?: Transport;
    present?: (change: { from: DeckState; to: DeckState }, apply: Apply) => void;
  },
): DeckStore {
  const identity: SyncStamp = {
    seq: 0,
    started: performance.timeOrigin + performance.now(),
    origin:
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
            byte.toString(16).padStart(2, "0"),
          ).join(""),
  };
  function readLocation(): DeckState {
    const location = parseLocation(window.location.hash, window.location.search);
    const nav = clampNav(location, manifest);
    return {
      syncStamp: identity,
      nav: { slide: nav.slide, click: nav.click },
      view: location.view,
      embedded: location.embedded,
      bridge: location.bridge,
    };
  }

  function writeLocation(state: DeckState, push: boolean) {
    const hash = formatHash({ ...state.nav, view: state.view });
    if (window.location.hash !== hash) {
      const url = window.location.pathname + window.location.search + hash;
      // A framed deck's history entries belong to the host page's tab: Back would step the
      // embedded deck instead of leaving the page, so inside another page every write replaces.
      if (push && !state.embedded && !state.bridge)
        window.history.pushState(window.history.state, "", url);
      else window.history.replaceState(window.history.state, "", url);
    }
  }

  const initial = readLocation();
  writeLocation(initial, false);
  const store = createStore<DeckState>(() => initial);
  let logical = initial;
  const apply: Apply = (options) => {
    const presented = store.getState();
    if (
      (!options?.keepPosition && positionChanged(presented.nav, logical.nav)) ||
      presented.leaving !== options?.leaving ||
      presented.view !== logical.view ||
      presented.embedded !== logical.embedded ||
      presented.bridge !== logical.bridge ||
      presented.audienceAspect !== logical.audienceAspect ||
      presented.screen !== logical.screen
    )
      store.setState(
        {
          ...logical,
          nav: options?.keepPosition ? presented.nav : logical.nav,
          leaving: options?.leaving,
        },
        true,
      );
  };
  function present(next: DeckState) {
    logical = next;
    if (options?.present) options.present({ from: store.getState(), to: logical }, apply);
    else apply();
  }
  const positionChanged = (a: NavState, b: NavState) => a.slide !== b.slide || a.click !== b.click;
  let lastAspect = window.innerWidth / window.innerHeight;
  function current(state = logical): SyncState {
    const { nav, view, audienceAspect, screen } = state;
    const aspect = view === "play" ? window.innerWidth / window.innerHeight : audienceAspect;
    return {
      nav,
      ...(aspect === undefined ? {} : { aspect }),
      ...(screen === undefined ? {} : { screen }),
    };
  }
  const signalListeners = new Set<(signal: DeckSignal) => void>();
  const session = options?.transport
    ? createSyncSession({
        id: identity.origin,
        startedAt: identity.started,
        transport: options.transport,
        current,
        onRemote(remote) {
          const previous = logical;
          const nav = clampNav(remote.nav, manifest);
          const next = {
            ...previous,
            syncStamp: session?.getStamp() ?? previous.syncStamp,
            nav,
            ...(remote.aspect === undefined ? {} : { audienceAspect: remote.aspect }),
            screen: remote.screen,
          };
          if (
            !positionChanged(nav, previous.nav) &&
            next.audienceAspect === previous.audienceAspect &&
            next.screen === previous.screen
          )
            return;
          writeLocation(next, nav.slide !== previous.nav.slide);
          present(next);
        },
        onSignal(signal) {
          for (const listener of [...signalListeners]) listener(signal);
        },
      })
    : undefined;
  function publish(next = logical): SyncStamp {
    const state = current(next);
    if (state.aspect !== undefined) lastAspect = state.aspect;
    session?.publish(state);
    return session?.getStamp() ?? { ...identity, seq: logical.syncStamp.seq + 1 };
  }
  function onLocation() {
    const previous = logical;
    const next = { ...previous, ...readLocation(), syncStamp: previous.syncStamp };
    writeLocation(next, false);
    if (
      next.nav.slide !== previous.nav.slide ||
      next.nav.click !== previous.nav.click ||
      next.view !== previous.view ||
      next.embedded !== previous.embedded ||
      next.bridge !== previous.bridge
    ) {
      if (positionChanged(next.nav, previous.nav)) {
        next.screen = undefined;
        next.syncStamp = publish(next);
      }
      present(next);
    }
  }
  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  function onResize() {
    if (
      !session ||
      logical.view !== "play" ||
      resizeTimer !== undefined ||
      window.innerWidth / window.innerHeight === lastAspect
    )
      return;
    resizeTimer = setTimeout(() => {
      resizeTimer = undefined;
      if (logical.view === "play") publish();
    }, 250);
  }
  function showScreen(screen: Screen) {
    if (!SCREENS.includes(screen))
      throw new Error(`Unknown screen "${String(screen)}": use "black", "white" or null.`);
    if (screen === logical.screen) return;
    const next = { ...logical, screen };
    present({ ...next, syncStamp: publish(next) });
  }
  window.addEventListener("hashchange", onLocation);
  window.addEventListener("popstate", onLocation);
  window.addEventListener("resize", onResize);
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    dispatch(action) {
      const previous = logical;
      if (previous.view === "overview" || previous.view === "print") return;
      if (previous.screen && STEP_ACTIONS.has(action.type)) {
        showScreen(undefined);
        return;
      }
      const nav = navigate(previous.nav, action, manifest);
      if (nav === previous.nav) return;
      const next = { ...previous, nav, screen: undefined };
      writeLocation(next, nav.slide !== previous.nav.slide);
      present({ ...next, syncStamp: publish(next) });
    },
    setView(view, position) {
      const previous = logical;
      const nav = position ? clampNav(position, manifest) : previous.nav;
      const moved = positionChanged(nav, previous.nav);
      if (view === previous.view && !moved) return;
      const next = { ...previous, view, nav, ...(moved ? { screen: undefined } : {}) };
      if (nav.slide !== previous.nav.slide) writeLocation({ ...previous, view }, false);
      writeLocation(next, nav.slide !== previous.nav.slide);
      present(moved ? { ...next, syncStamp: publish(next) } : next);
    },
    setScreen(screen) {
      showScreen(screen ?? undefined);
    },
    signal(signal) {
      session?.signal(signal);
    },
    onSignal(listener) {
      signalListeners.add(listener);
      return () => {
        signalListeners.delete(listener);
      };
    },
    destroy() {
      signalListeners.clear();
      if (options?.present) cancelPresentation(options.present);
      window.removeEventListener("hashchange", onLocation);
      window.removeEventListener("popstate", onLocation);
      window.removeEventListener("resize", onResize);
      clearTimeout(resizeTimer);
      session?.close();
    },
  };
}
