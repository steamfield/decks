/** Lets an entrance wait for the slide change it arrives in, or skip it on Back. */

/**
 * True while a live slide change brings a slide back. An entrance on it is already over, so it
 * shows its end state at once. Read it in a layout effect.
 */
export function arrivedByBack(): boolean {
  const html = document.documentElement;
  return html.hasAttribute("data-deck-live") && html.dataset.deckNav === "backward";
}

/**
 * Calls `run` when the slide change in progress lets the new slide's entrance start, or at once when
 * there is none. Under `carry` that is while the last lines are still landing.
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
