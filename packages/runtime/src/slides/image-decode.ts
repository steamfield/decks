/** Image readiness holds settled(), outside the film motion probes. */
const decodes = new WeakMap<HTMLImageElement, { src: string; pending: boolean }>();

/** Recheck the active subtree each frame so removed images cannot hold a capture. */
export function trackImages() {
  const visible = new WeakMap<Element, boolean>();
  let observer: IntersectionObserver | undefined;
  function lazyPending(image: HTMLImageElement) {
    // currentSrc can stay empty during a request. Intersection also accounts for clipping.
    observer ??= new IntersectionObserver((entries) => {
      for (const entry of entries) visible.set(entry.target, entry.isIntersecting);
    });
    observer.observe(image);
    return visible.get(image) ?? true;
  }
  /** The URL of each image still loading or decoding. */
  function pending() {
    const waiting: string[] = [];
    for (const image of document.querySelectorAll<HTMLImageElement>(
      '[data-deck-active] img, [data-deck-context="print"] img',
    )) {
      if (!image.complete) {
        decodes.delete(image);
        if (image.loading !== "lazy" || image.currentSrc || lazyPending(image))
          waiting.push(image.currentSrc || image.src);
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
      if (state.pending) waiting.push(image.currentSrc);
    }
    return waiting;
  }

  return { pending, disconnect: () => observer?.disconnect() };
}
