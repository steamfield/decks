/** The common scale, stacked blocks and direct label positions for a stacked column chart. */
import { stackEndLabels } from "../geometry/scales";
import type { Series } from "./data-template-props";
import { valueAxis } from "./value-axis";

const LABEL_HEIGHT = 12;

/**
 * Places validated segments from the baseline up, reserving space for labels on each build beat.
 *
 * @throws {Error} When the largest group total cannot define a positive, finite value axis.
 */
export function stackedBarsLayout(segments: readonly Series[], groups: number, normalize: boolean) {
  const totals = Array.from({ length: groups }, (_, group) =>
    segments.reduce((total, { values }) => total + (values[group] ?? 0), 0),
  );
  const axis = normalize ? valueAxis([0, 25, 50, 75, 100]) : valueAxis(Math.max(...totals));
  const running = totals.map(() => 0);
  const blocks = segments.map(({ values }) =>
    totals.map((total, group) => {
      const ceiling = normalize ? total : axis.ceiling;
      const before = running[group] ?? 0;
      const value = values[group] ?? 0;
      running[group] = before + value;
      return { bottom: (before / ceiling) * 100, height: (value / ceiling) * 100 };
    }),
  );
  const labelAnchors = blocks.map((row) => {
    const last = row.at(-1);
    return last ? 100 - last.bottom - last.height / 2 : 100;
  });
  const labelTops = labelAnchors.map((_, beat) =>
    stackEndLabels(
      // Keep labels in stack order even when two empty segments share the same level.
      labelAnchors
        .slice(0, beat + 1)
        .map((top, index) => ({
          y: Math.min(top, 100 - index * LABEL_HEIGHT),
          h: LABEL_HEIGHT,
        }))
        .reverse(),
    ).reverse(),
  );
  return { axis, blocks, labelAnchors, labelTops };
}
