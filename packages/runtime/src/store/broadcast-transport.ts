import type { DeckSignal, SyncMessage, Transport } from "@react-decks/core";

const isFiniteNumber = (value: unknown) => typeof value === "number" && Number.isFinite(value);

function isSignal(value: unknown): value is DeckSignal {
  if (typeof value !== "object" || value === null || !("kind" in value)) return false;
  if (value.kind === "laser-off" || value.kind === "video-toggle" || value.kind === "video-query")
    return true;
  if (value.kind === "laser")
    return "x" in value && isFiniteNumber(value.x) && "y" in value && isFiniteNumber(value.y);
  return (
    value.kind === "video-state" &&
    "slide" in value &&
    isFiniteNumber(value.slide) &&
    "playing" in value &&
    typeof value.playing === "boolean" &&
    "time" in value &&
    isFiniteNumber(value.time) &&
    "duration" in value &&
    isFiniteNumber(value.duration) &&
    "muted" in value &&
    typeof value.muted === "boolean"
  );
}

function isMessage(value: unknown): value is SyncMessage {
  if (
    typeof value !== "object" ||
    value === null ||
    !("type" in value) ||
    !("from" in value) ||
    typeof value.from !== "string"
  )
    return false;
  if (value.type === "hello") return true;
  if (value.type === "signal") return "signal" in value && isSignal(value.signal);
  if (value.type !== "state" || !("state" in value) || !("stamp" in value)) return false;
  const { state, stamp } = value;
  if (
    typeof state !== "object" ||
    state === null ||
    !("nav" in state) ||
    typeof stamp !== "object" ||
    stamp === null
  )
    return false;
  const { nav } = state;
  return (
    typeof nav === "object" &&
    nav !== null &&
    "slide" in nav &&
    typeof nav.slide === "number" &&
    Number.isFinite(nav.slide) &&
    "click" in nav &&
    typeof nav.click === "number" &&
    Number.isFinite(nav.click) &&
    "seq" in stamp &&
    typeof stamp.seq === "number" &&
    Number.isFinite(stamp.seq) &&
    "started" in stamp &&
    typeof stamp.started === "number" &&
    Number.isFinite(stamp.started) &&
    "origin" in stamp &&
    typeof stamp.origin === "string" &&
    (!("aspect" in state) || (typeof state.aspect === "number" && Number.isFinite(state.aspect))) &&
    (!("screen" in state) ||
      state.screen === undefined ||
      state.screen === "black" ||
      state.screen === "white")
  );
}

export function createBroadcastTransport(channelId: string): Transport {
  const channel = new BroadcastChannel(channelId);
  return {
    post: (message) => channel.postMessage(message),
    subscribe(listener) {
      const receive = (event: MessageEvent<unknown>) => {
        // Another tab may still be running an older build with a different protocol.
        if (isMessage(event.data)) listener(event.data);
      };
      channel.addEventListener("message", receive);
      return () => channel.removeEventListener("message", receive);
    },
    close: () => channel.close(),
  };
}
