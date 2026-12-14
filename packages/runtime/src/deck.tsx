/** The `<Deck>` root: the deck and presentation providers and the view the URL asks for. */
import { type ReactElement, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDeckAttention } from "./embed/deck-attention";
import { DeckContext, PresentationContext, useDeckContext, useDeckSelector } from "./hooks";
import { deckMotionMode, subscribeMotionMode } from "./motion-mode";
import { useDeckKeys } from "./navigation/deck-keys";
import { GoToDialog } from "./navigation/go-to-dialog";
import { createSlideModules, type DeckSource } from "./source";
import type { DeckStore } from "./store/store";
import { parseTimerRecord, timerKey, timerRecord } from "./talk-time";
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

/** The saved start of this deck's timer in this tab, or null when none was saved. */
function loadTimerStart(deck: string): number | null {
  try {
    return parseTimerRecord(window.sessionStorage.getItem(timerKey(deck)));
  } catch {
    // Storage can be blocked (a sandboxed embed): the timer then lasts as long as the page.
    return null;
  }
}

/** Saves the timer's start for a reload of this tab, or clears it when the timer is reset. */
function saveTimerStart(deck: string, started: number | null): void {
  try {
    if (started === null) window.sessionStorage.removeItem(timerKey(deck));
    else window.sessionStorage.setItem(timerKey(deck), timerRecord(started));
  } catch {
    // See loadTimerStart: without storage the timer is not kept across a reload.
  }
}

function Presentation(): ReactElement {
  const { source, store } = useDeckContext();
  const deck = source.manifest.name;
  const [started, setStarted] = useState(() => loadTimerStart(deck));
  useEffect(() => saveTimerStart(deck, started), [deck, started]);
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
      if (nav.slide !== previous.slide || nav.click !== previous.click)
        setStarted((value) => value ?? Date.now());
      previous = nav;
    });
  }, [store]);
  // Changes only when the timer starts or is reset, so the slide tree does not render per second.
  const value = useMemo(() => ({ home, started, reset: () => setStarted(null) }), [started]);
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
