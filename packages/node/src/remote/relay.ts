/**
 * The remote relay: tracks the deck windows connected to the dev server, pushes the room's
 * position, talk time and blank screen to every remote, and forwards a remote's intents to one
 * window.
 */
import { isDeepStrictEqual } from "node:util";
import type {
  RemoteClientMessage,
  RemoteDeck,
  RemoteIntent,
  RemotePosition,
  RemoteServerMessage,
} from "@react-decks/core";

type Window = (intent: RemoteIntent) => void;
type Remote = (message: RemoteServerMessage) => void;

/** Creates the relay for one deck, starting from its remote payload `deck`. */
export function createRelay(deck: RemoteDeck) {
  const windows = new Map<
    Window,
    { view: RemotePosition["view"]; focusedPlay: boolean; focused: boolean }
  >();
  // A remote that received waiting needs a position even if the next report repeats it.
  const remotes = new Map<Remote, boolean>();
  let position: Pick<RemotePosition, "slide" | "click" | "screen"> | undefined;
  let started: number | undefined;
  function current(now = performance.now()): RemoteServerMessage {
    return position && windows.size
      ? {
          type: "position",
          ...position,
          elapsed: started === undefined ? null : Math.floor(now - started),
        }
      : { type: "waiting" };
  }
  function send(remote: Remote, message: RemoteServerMessage) {
    if (message.type === "waiting" || message.type === "position")
      remotes.set(remote, message.type === "waiting");
    remote(message);
  }
  function broadcast(message: RemoteServerMessage) {
    for (const remote of remotes.keys()) send(remote, message);
  }
  function target() {
    let play: Window | undefined;
    let presenter: Window | undefined;
    let background: Window | undefined;
    for (const [window, report] of windows) {
      if (report.focusedPlay) play = window;
      if (report.view === "presenter") presenter = window;
      if (report.view === "play") background = window;
    }
    return play ?? presenter ?? background;
  }
  return {
    connect(remote: Remote) {
      remote({ type: "deck", deck });
      send(remote, current());
      return () => remotes.delete(remote);
    },
    updateDeck(updated: RemoteDeck) {
      // Every slide save rebuilds the payload; one that only changed slide body text is equal.
      if (isDeepStrictEqual(updated, deck)) return;
      deck = updated;
      broadcast({ type: "deck", deck });
    },
    report(window: Window, { slide, click, view, focused, screen }: RemotePosition) {
      const first = windows.size === 0;
      const previous = windows.get(window);
      const focusedPlay = view === "play" && (focused || previous?.focusedPlay === true);
      const gainedFocus = focused && (previous?.view !== "play" || !previous.focused);
      // Insertion order breaks ties even if two focus reports arrive in the same millisecond.
      if (!focusedPlay || gainedFocus) windows.delete(window);
      windows.set(window, { view, focusedPlay, focused });
      const moved =
        position !== undefined && (slide !== position.slide || click !== position.click);
      const screenChanged = position !== undefined && screen !== position.screen;
      const now = performance.now();
      // Blanking the screen is not talk progress, so only a move starts the timer.
      if (moved) started ??= now;
      if (!first && !moved && !screenChanged) {
        if (target()) {
          for (const [remote, waiting] of remotes) if (waiting) send(remote, current());
        }
        return;
      }
      position = { slide, click, ...(screen === undefined ? {} : { screen }) };
      broadcast(current(now));
    },
    disconnect(window: Window) {
      if (windows.delete(window) && !windows.size) broadcast({ type: "waiting" });
    },
    receive(remote: Remote, message: RemoteClientMessage) {
      switch (message.type) {
        case "ping":
          remote({ type: "pong" });
          return;
        case "reset-timer":
          started = undefined;
          broadcast(current());
          return;
        default: {
          const window = target();
          if (window) window(message);
          else send(remote, { type: "waiting" });
        }
      }
    },
  };
}
