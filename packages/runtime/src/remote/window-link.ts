/**
 * Joins a deck window to the remote relay: reports the window's position, view, focus and the
 * room's blank screen, and applies the intents a remote sends.
 */
import type { RemotePosition } from "@react-decks/core";
import type { DeckStore } from "../store/store";
import type { RemoteLink } from "./remote-link";

/**
 * Reports `store`'s position to `link` whenever any reported field changes and routes the
 * link's intents into the store. Returns a function that disconnects both directions.
 */
export function connectWindow(store: DeckStore, link: RemoteLink): () => void {
  let previous: RemotePosition | undefined;
  function report() {
    const { nav, view, screen } = store.getState();
    if (view === "print") {
      previous = undefined;
      return;
    }
    const focused = document.hasFocus();
    if (
      previous?.slide === nav.slide &&
      previous.click === nav.click &&
      previous.view === view &&
      previous.focused === focused &&
      previous.screen === screen
    )
      return;
    previous = { ...nav, view, focused, ...(screen === undefined ? {} : { screen }) };
    link.report(previous);
  }
  const unsubscribe = store.subscribe(report);
  const stopIntents = link.onIntent((intent) =>
    intent.type === "screen" ? store.setScreen(intent.screen) : store.dispatch(intent),
  );
  window.addEventListener("focus", report);
  window.addEventListener("blur", report);
  report();
  return () => {
    unsubscribe();
    stopIntents();
    window.removeEventListener("focus", report);
    window.removeEventListener("blur", report);
  };
}
