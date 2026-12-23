/** Image readiness is sampled only by settled(), outside the film motion probes. */
const decodes = new WeakMap<HTMLImageElement, { src: string; pending: boolean }>();

/** Recheck the active subtree each frame so removed images cannot hold a capture. */
export function imagesPending() {
  let waiting = false;
  for (const image of document.querySelectorAll<HTMLImageElement>("[data-deck-active] img")) {
    if (!image.complete) {
      decodes.delete(image);
      if (image.loading !== "lazy" || image.currentSrc || inViewport(image)) waiting = true;
      continue;
    }
    if (!image.currentSrc || !image.decode) continue;
    let state = decodes.get(image);
    if (state?.src !== image.currentSrc) {
      const decode = { src: image.currentSrc, pending: true };
      decodes.set(image, decode);
      state = decode;
      // Broken images are terminal too. There is no future frame to wait for.
      const finished = () => {
        decode.pending = false;
      };
      void image.decode().then(finished, finished);
    }
    waiting ||= state.pending;
  }
  return waiting;
}

// Chromium leaves currentSrc empty even during a visible lazy image's request.
function inViewport(image: HTMLImageElement) {
  if (!image.getClientRects().length) return false;
  const { top, bottom, left, right } = image.getBoundingClientRect();
  return bottom >= 0 && right >= 0 && top < window.innerHeight && left < window.innerWidth;
}
