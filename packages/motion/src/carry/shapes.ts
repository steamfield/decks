/** A theme's shapes are one set of objects for the whole deck, so they travel from slide to slide. */
import type { SlideChange } from "@react-decks/runtime";

/** What can differ between a shape on one slide and on the next, besides where it is. */
const LOOK = [
  "width",
  "height",
  "translate",
  "rotate",
  "scale",
  "transform",
  "borderRadius",
  "borderWidth",
  "borderColor",
  "backgroundColor",
  "clipPath",
  "opacity",
] as const;

function look(shape: HTMLElement): Keyframe {
  const style = getComputedStyle(shape);
  return Object.fromEntries(LOOK.map((property) => [property, style[property]]));
}

/** How far the old slide's copy is from the new one's, in canvas pixels. */
function distance(leaving: HTMLElement, arriving: HTMLElement): Keyframe {
  const from = getComputedStyle(leaving);
  const to = getComputedStyle(arriving);
  const [x, y] = (["left", "top"] as const).map(
    (side) => Number.parseFloat(from[side]) - Number.parseFloat(to[side]),
  );
  return { translate: `${x}px ${y}px` };
}

function isShowing(shape: HTMLElement) {
  return getComputedStyle(shape).display !== "none";
}

/** Where a shape goes when the other slide does not show it. One that names no place fades. */
function offstage(shape: HTMLElement): Keyframe {
  const away = getComputedStyle(shape).getPropertyValue("--deck-shape-away").trim();
  return away ? { translate: away } : { opacity: 0 };
}

/**
 * Moves each shape from its place on the old slide to its place on the new one. Only the new slide's
 * copy is seen while it travels. A shape that one slide does not show leaves or arrives by itself.
 *
 * Only the far end is a keyframe, and the distance is added to the shape's own place. A click on the
 * new slide while the shape is on its way can then move that place, with its own transition.
 */
export function shapes(
  { from, to }: SlideChange,
  animate: (shape: HTMLElement, keyframes: Keyframe[], composite?: CompositeOperation) => void,
) {
  for (const arriving of to.root.querySelectorAll<HTMLElement>(":scope > [data-deck-shape]")) {
    const leaving = from.root.querySelector<HTMLElement>(
      `:scope > [data-deck-shape="${arriving.dataset.deckShape}"]`,
    );
    if (!leaving) continue;
    if (isShowing(leaving) && isShowing(arriving)) {
      const away = distance(leaving, arriving);
      animate(arriving, [{ ...look(leaving), offset: 0 }]);
      animate(arriving, [{ ...away, offset: 0 }], "add");
      animate(leaving, [{ opacity: 0 }, { opacity: 0 }]);
    } else if (isShowing(arriving)) {
      animate(arriving, [{ ...offstage(arriving), offset: 0 }]);
    } else if (isShowing(leaving)) {
      animate(leaving, [{ ...offstage(leaving), offset: 1 }]);
    }
  }
}
