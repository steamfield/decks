/** The page's one live room, shared by every slide, and whether it is open. */
import { openRoom, type Room } from "./room";
import { loadSurfaces } from "./surfaces";

/** `closed` until a slide first asks for it. A `failed` room leaves the stills showing. */
export type LiveRoom =
  | { readonly status: "closed" | "opening" | "failed" }
  | { readonly status: "open"; readonly room: Room };

/** The faces the wall is lettered in. A line measured before its face loads would be misplaced. */
const FACES = [
  "500 40px 'Archivo Variable'",
  "620 40px 'Archivo Variable'",
  "800 40px 'Archivo Variable'",
  "500 condensed 40px 'Martian Mono Variable'",
];

let live: LiveRoom = { status: "closed" };
const listeners = new Set<() => void>();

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
  Promise.all([loadSurfaces(), ...FACES.map((face) => document.fonts.load(face))])
    .then(([surfaces]) => set({ status: "open", room: openRoom(surfaces, fail) }))
    .catch(fail);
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
