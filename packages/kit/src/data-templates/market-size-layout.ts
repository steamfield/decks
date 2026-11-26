/** Shared coordinates for the nested circles and their leader lines. */
import { stackEndLabels } from "../geometry/scales";

const LARGEST_HEIGHT = 90;

/** The circles' common centre, as a percentage of the plot width. */
export const CIRCLE_LEFT = 25;

/** The start of the label column, as a percentage of the plot width. */
export const LABEL_LEFT = 59;

/** Returns the horizontal shift in plot percent that centres the circles and label column together. */
export function marketSizeShift(plotWidth: number, plotHeight: number, labelWidth: number): number {
  const left = (plotWidth * CIRCLE_LEFT) / 100 - (plotHeight * LARGEST_HEIGHT) / 200;
  const right = (plotWidth * LABEL_LEFT) / 100 + labelWidth;
  return ((plotWidth - left - right) / plotWidth) * 50;
}

/** Scales markets by area and resolves overlaps using the measured label heights in plot percent. */
export function marketSizeLayout(values: readonly number[], labelHeights: readonly number[] = []) {
  const largest = values[0] ?? 1;
  const circles = values.map((value) => {
    const height = Math.sqrt(value / largest) * LARGEST_HEIGHT;
    return { height, circleTop: 100 - height };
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
