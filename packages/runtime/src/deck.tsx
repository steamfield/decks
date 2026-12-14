/** The `<Deck>` root: the deck and presentation providers and the view the URL asks for. */
import { type ReactElement, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDeckAttention } from "./embed/deck-attention";
import { DeckContext, PresentationContext, useDeckContext, useDeckSelector } from "./hooks";
import { deckMotionMode, subscribeMotionMode } from "./motion-mode";
import { useDeckKeys } from "./navigation/deck-keys";
import { GoToDialog } from "./navigation/go-to-dialog";
import { createSlideModules, type DeckSource } from "./source";
import type { DeckStore } from "./store/store";
import {
  arriveAt,
  parseTimerRecord,
  startTiming,
  type TalkTiming,
  timerKey,
  timerRecord,
} from "./talk-time";
import { OverviewView } from "./views/overview-view";
import { PlayView } from "./views/play-view";
import { PresenterView } from "./views/presenter-view";
import { PrintView } from "./views/print-view";

function DeckView(): ReactElement {
  const view = useDeckSelector((state) => state.view);
  useDeckKeys();
  useDeckAttention();
  useLayoutEffect(() => {
    const html = document.documentElement;
    const previousView = html.getAttribute("data-deck-view");
    const previousMotion = html.getAttribute("data-deck-motion");
    html.setAttribute("data-deck-view", view);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    function updateMotion() {
      html.setAttribute("data-deck-motion", deckMotionMode(view, reduced?.matches === true));
    }
    updateMotion();
    reduced?.addEventListener("change", updateMotion);
    const unsubscribe = subscribeMotionMode(updateMotion);
    return () => {
      unsubscribe();
      reduced?.removeEventListener("change", updateMotion);
      if (previousView === null) html.removeAttribute("data-deck-view");
      else html.setAttribute("data-deck-view", previousView);
      if (previousMotion === null) html.removeAttribute("data-deck-motion");
      else html.setAttribute("data-deck-motion", previousMotion);
    };
  }, [view]);
  if (view === "overview") return <OverviewView />;
  if (view === "print") return <PrintView />;
  return (
    <>
      {view === "presenter" ? <PresenterView /> : <PlayView />}
      <GoToDialog />
    </>
  );
}

/** The saved timer of this deck in this tab, or null when none was saved. */
function loadTiming(deck: string): TalkTiming | null {
  try {
    return parseTimerRecord(window.sessionStorage.getItem(timerKey(deck)));
  } catch {
    // Storage can be blocked (a sandboxed embed): the timer then lasts as long as the page.
    return null;
  }
}

/** Saves the timer for a reload of this tab, or clears it when the timer is reset. */
function saveTiming(deck: string, timing: TalkTiming | null): void {
  try {
    if (timing === null) window.sessionStorage.removeItem(timerKey(deck));
    else window.sessionStorage.setItem(timerKey(deck), timerRecord(timing));
  } catch {
    // See loadTiming: without storage the timer is not kept across a reload.
  }
}

function Presentation(): ReactElement {
  const { source, store } = useDeckContext();
  const deck = source.manifest.name;
  const [saved] = useState(() => loadTiming(deck));
  // The slide and arrival change on every slide, which only the saved record needs, so they
  // live in a ref; `started` is state because the timer displays read it.
  const timing = useRef(saved);
  const [started, setStarted] = useState(saved?.started ?? null);
  const home = useRef<"play" | "presenter">(
    store.getState().view === "presenter" ||
      (store.getState().view === "overview" && window.name.startsWith("react-decks-presenter:"))
      ? "presenter"
      : "play",
  );
  useLayoutEffect(() => {
    let previous = store.getState().nav;
    return store.subscribe(() => {
      const { nav, view } = store.getState();
      if (view === "play" || view === "presenter") home.current = view;
      if (nav.slide !== previous.slide || nav.click !== previous.click) {
        const now = Date.now();
        const current = timing.current;
        const next =
          current === null ? startTiming(now, nav.slide) : arriveAt(current, nav.slide, now);
        if (next !== current) {
          timing.current = next;
          saveTiming(deck, next);
          setStarted(next.started);
        }
      }
      previous = nav;
    });
  }, [store, deck]);
  const reset = useCallback(() => {
    timing.current = null;
    saveTiming(deck, null);
    setStarted(null);
  }, [deck]);
  // Changes only when the timer starts or is reset, so the slide tree does not render per second.
  const value = useMemo(() => ({ home, started, reset }), [started, reset]);
  return (
    <PresentationContext value={value}>
      <DeckView />
    </PresentationContext>
  );
}

/** Renders a deck from its source, driven by `store`. */
export function Deck({ source, store }: { source: DeckSource; store: DeckStore }): ReactElement {
  const value = useMemo(() => {
    return { source, store, modules: createSlideModules(source) };
  }, [source, store]);
  return (
    <DeckContext value={value}>
      <Presentation />
    </DeckContext>
  );
}
