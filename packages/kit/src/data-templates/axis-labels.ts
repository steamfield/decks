/**
 * Which category labels a crowded axis prints. A time axis with twenty-four points has room for
 * about eight labels at presentation size; the rest are implied by their neighbours.
 */

/** The most labels an axis prints before it starts skipping. */
const MOST_LABELS = 8;

/**
 * The indexes of the labels to print for `count` categories: all of them when they fit,
 * otherwise evenly spaced ones from the first, and always the last.
 */
export function shownLabels(count: number): readonly number[] {
  if (count <= MOST_LABELS) return Array.from({ length: count }, (_, index) => index);
  const last = count - 1;
  const step = Math.ceil(last / (MOST_LABELS - 1));
  // The last label hangs inward from the edge, so a spaced one needs a full step of room before it.
  const spaced = Array.from({ length: Math.ceil(count / step) }, (_, index) => index * step).filter(
    (index) => last - index >= step,
  );
  return [...spaced, last];
}
