/** Lets an entrance wait for the slide change it arrives in. */

/**
 * Calls `run` when the slide change in progress has finished, or at once when there is none.
 * Returns a function that cancels a call still waiting.
 */
export function afterTransition(run: () => void): () => void {
  const html = document.documentElement;
  if (!html.hasAttribute("data-deck-transition")) {
    run();
    return () => {};
  }
  const observer = new MutationObserver(() => {
    if (html.hasAttribute("data-deck-transition")) return;
    observer.disconnect();
    run();
  });
  observer.observe(html, { attributes: true, attributeFilter: ["data-deck-transition"] });
  return () => observer.disconnect();
}
