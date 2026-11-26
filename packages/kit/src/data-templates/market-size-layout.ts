/** Shared coordinates for the nested circles and their leader lines. */
import { stackEndLabels } from "../geometry/scales";

const LARGEST_HEIGHT = 90;

/** Scales markets by area and resolves overlaps using the measured label heights in plot percent. */
export function marketSizeLayout(values: readonly number[], labelHeights: readonly number[] = []) {
  const largest = values[0] ?? 1;
  const circles = values.map((value) => {
    const ratio = Math.sqrt(value / largest);
    const height = ratio * LARGEST_HEIGHT;
    return { diameter: 100 * ratio, height, circleTop: 100 - height };
  });
  const labelTops = stackEndLabels(
    circles.map(({ circleTop }, index) => ({ y: circleTop, h: labelHeights[index] ?? 0 })),
  );
  // The space below the plot can hold half a label. Pull a crowded stack back from that edge.
  let limit = 100;
  for (let index = circles.length - 1; index >= 0; index--) {
    const top = Math.min(labelTops[index] ?? limit, limit);
    labelTops[index] = top;
    limit = top - ((labelHeights[index] ?? 0) + (labelHeights[index - 1] ?? 0)) / 2;
  }
  return circles.map((circle, index) => ({
    ...circle,
    labelTop: labelTops[index] ?? circle.circleTop,
  }));
}
