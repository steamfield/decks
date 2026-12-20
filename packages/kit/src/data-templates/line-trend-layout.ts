/** Plot coordinates and end-label positions for a line trend. */
import { stackEndLabels } from "../geometry/scales";
import type { Series } from "./data-template-props";
import { categoryLeft } from "./value-plot";

/**
 * The height one label takes, in percent of the plot: end labels stack this far apart, and the
 * comparison's labels use the same unit.
 */
export const LABEL_HEIGHT = 12;

/** Places validated series in a 0 to 100 plot and positions each label from its reveal onwards. */
export function lineTrendLayout(series: readonly Series[], ceiling: number) {
  const lines = series.map(({ values }) => {
    const points = values.map((value, index) => ({
      left: categoryLeft(index, values.length, "points"),
      top: 100 - (value / ceiling) * 100,
    }));
    const path = points.map(({ left, top }, i) => `${i === 0 ? "M" : "L"}${left} ${top}`).join(" ");
    return { path, points };
  });
  const ends = lines.map(({ points }) => points.at(-1)?.top ?? 0);
  const beats = ends.map((_, index) => endLabelTops(ends.slice(0, index + 1)));
  return lines.map((line, index) => ({
    ...line,
    endTops: beats.slice(index).map((tops) => tops[index] ?? 0),
  }));
}

function endLabelTops(preferred: readonly number[]): number[] {
  const ends = preferred.map((y, index) => ({ index, y })).sort((a, b) => a.y - b.y);
  // Reserve space for the labels below each centre so a cluster fits at the baseline.
  const stacked = stackEndLabels(
    ends.map(({ y }, rank) => ({
      y: Math.min(y, 100 - (ends.length - 1 - rank) * LABEL_HEIGHT),
      h: LABEL_HEIGHT,
    })),
  );
  return preferred.map((_, index) => stacked[ends.findIndex((end) => end.index === index)] ?? 0);
}
