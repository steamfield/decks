/** The page's one live room, shared by every slide, and whether it is open. */
import { registerSettleProbe } from "@steamfield/decks";
import { duration } from "@steamfield/decks/motion";
import { openGraphics } from "./graphics";
import { openRoom, type Room } from "./room";
import { loadSurfaces } from "./surfaces";

/**
 * `closed` until a slide first asks for it. While it is `late` the stills show, and they stay for
 * good when it has `failed`.
 */
export type LiveRoom =
  | { readonly status: "closed" | "opening" | "late" | "failed" }
  | { readonly status: "open"; readonly room: Room };

/** The faces the wall is lettered in. A line measured before its face loads would be misplaced. */
const FACES = [
  "500 40px 'Archivo Variable'",
  "620 40px 'Archivo Variable'",
  "800 40px 'Archivo Variable'",
  "500 condensed 40px 'Martian Mono Variable'",
];

/** How long the first state stays dark for a room that is about to open. */
const SOON_MS = 1200;

let live: LiveRoom = { status: "closed" };
/** Resolves once the still that stands in for a late room is up. */
let stillUp = Promise.resolve();
const listeners = new Set<() => void>();

// The page is dark while the room opens, so a poster or a capture has to wait for it.
registerSettleProbe(() => live.status === "opening", "the live room");

function set(state: LiveRoom) {
  live = state;
  for (const listener of [...listeners]) listener();
}

function fail(cause: unknown) {
  console.warn("The live room is not available, so slides show stills.", cause);
  set({ status: "failed" });
}

/** Opens the room once for the page. A room that fails stays failed until the page reloads. */
export function openLiveRoom(): void {
  if (live.status !== "closed") return;
  set({ status: "opening" });
  setTimeout(standIn, SOON_MS);
  open().catch(fail);
}

function standIn() {
  if (live.status !== "opening") return;
  set({ status: "late" });
  stillUp = new Promise((resolve) => setTimeout(resolve, duration.slow * 1000));
}

async function open() {
  const graphics = openGraphics();
  const [surfaces] = await Promise.all([
    loadSurfaces(),
    ...FACES.map((face) => document.fonts.load(face)),
  ]);
  // The room takes over at full light, so it would jump from a still that is halfway up.
  await stillUp;
  set({ status: "open", room: openRoom(graphics, surfaces, live.status === "late", fail) });
}

/** The room as it is now, for `useSyncExternalStore`. */
export function liveRoom(): LiveRoom {
  return live;
}

/** Calls `listener` whenever the room opens or fails, until the returned function is called. */
export function subscribeLiveRoom(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
