/**
 * Playing and pausing a slide's video: starting playback under the browser's autoplay policy,
 * and the one video in this window that the `k` key toggles, which is the active slide's.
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
  if (!active) return false;
  toggleVideo(active);
  return true;
}

/** Plays `video` when it is paused and pauses it when it is playing. */
export function toggleVideo(video: HTMLVideoElement): void {
  if (video.paused) playVideo(video);
  else video.pause();
}

/**
 * Starts `video`. When the autoplay policy refuses sound, it plays muted instead; any other
 * refusal is logged with the video's source.
 */
export function playVideo(video: HTMLVideoElement): void {
  playAllowingMute(video).catch((cause: unknown) => {
    // A pause() or a new source interrupting play() is the deck stopping the video on purpose.
    if (hasName(cause, "AbortError")) return;
    console.error(new Error(`Video ${video.currentSrc || video.src} failed to play`, { cause }));
  });
}

async function playAllowingMute(video: HTMLVideoElement): Promise<void> {
  try {
    await video.play();
  } catch (cause) {
    if (!hasName(cause, "NotAllowedError") || video.muted) throw cause;
    video.muted = true;
    await video.play();
  }
}

function hasName(error: unknown, name: string): boolean {
  return error instanceof DOMException && error.name === name;
}
