/**
 * Publishes where a slide's named parts come to rest, as CSS variables on its root, so a theme can
 * place a shape by them.
 */

/** Each published name and the element it measures. */
const PARTS = {
  title: '[data-deck-part="title"]',
  value: '[data-deck-part="value"]',
  current: '[aria-current]:not([aria-current="false"]) [data-deck-part="marker"]',
  finding: '[data-deck-part="finding"]',
};
const SIDES = ["x", "y", "w", "h"] as const;

/** The first match that has a box. A zero-width marker has one; a part in `display: none` has not. */
function findPart(root: HTMLElement, selector: string): HTMLElement | undefined {
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).find(
    (el) => el instanceof HTMLElement && el.getClientRects().length > 0,
  );
}

/**
 * The part's box from the slide's top left corner, in canvas pixels. `offset*` leaves out transforms,
 * which entrances animate and the canvas is scaled by.
 */
function restingBox(part: HTMLElement, root: HTMLElement): Record<(typeof SIDES)[number], number> {
  let x = part.offsetLeft;
  let y = part.offsetTop;
  for (
    let parent = part.offsetParent;
    parent instanceof HTMLElement && parent !== root;
    parent = parent.offsetParent
  ) {
    // An offset is measured from inside the parent's border.
    x += parent.offsetLeft + parent.clientLeft;
    y += parent.offsetTop + parent.clientTop;
  }
  return { x, y, w: part.offsetWidth, h: part.offsetHeight };
}

function writeParts(root: HTMLElement) {
  for (const [name, selector] of Object.entries(PARTS)) {
    const part = findPart(root, selector);
    const box = part && restingBox(part, root);
    for (const side of SIDES) {
      const variable = `--deck-${name}-${side}`;
      if (box) root.style.setProperty(variable, `${box[side]}px`);
      else root.style.removeProperty(variable);
    }
  }
}

/**
 * Writes `--deck-<part>-x`, `-y`, `-w` and `-h` on the slide for its title, value, current marker and
 * finding, and clears those of a part it does not show. Measures again when fonts finish loading and
 * when a direct child of the slide or a named part changes size. A template's wrapper has no box to
 * change size, so its parts are what report it.
 *
 * @returns Stops measuring. The variables stay, so the next call can move a shape on from them.
 */
export function publishParts(root: HTMLElement): () => void {
  const measure = () => writeParts(root);
  measure();
  // jsdom has neither of these.
  document.fonts?.addEventListener("loadingdone", measure);
  const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
  for (const el of root.querySelectorAll(":scope > :not([data-deck-layer]), [data-deck-part]"))
    observer?.observe(el);
  return () => {
    document.fonts?.removeEventListener("loadingdone", measure);
    observer?.disconnect();
  };
}
