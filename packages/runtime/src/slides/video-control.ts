/**
 * The video the `k` key plays and pauses: the active slide's, in this window. Scaffold stub;
 * lane 2/a implements it.
 */

let active: HTMLVideoElement | undefined;

/** Makes `element` the one `k` toggles; the returned function releases it. */
export function registerActiveVideo(element: HTMLVideoElement): () => void {
  active = element;
  return () => {
    if (active === element) active = undefined;
  };
}

/** Plays or pauses the registered video; false when there is none. */
export function toggleActiveVideo(): boolean {
  return active !== undefined;
}
