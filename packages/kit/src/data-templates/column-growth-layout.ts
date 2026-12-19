/** The shared scale and proportional heights for columns in the order the author supplied. */
import type { Datum } from "../motion-templates/motion-template-props";
import { calloutSide, measureChange } from "./column-compare";
import { valueAxis } from "./value-axis";

/**
 * Lays out validated columns and places the callout for the compared pair, the first and last
 * column unless the chart names another.
 *
 * @param pair - The compared columns' indexes, already resolved by `resolveColumnCompare`.
 * @returns The axis, each column's height in percent of the plot, the callout's side, whether
 *   the plot must make room above for it, and `change`: the whole-percent relative change
 *   across the pair, undefined when it starts from 0.
 * @throws {Error} When the largest value cannot define a positive, finite value axis.
 */
export function columnGrowthLayout(
  columns: readonly Datum[],
  pair: { readonly from: number; readonly to: number } = { from: 0, to: columns.length - 1 },
) {
  const values = columns.map(({ value }) => value);
  const axis = valueAxis(Math.max(...values));
  const from = values[pair.from] ?? 0;
  const to = values[pair.to] ?? 0;
  const side = calloutSide(from, to);
  // Allow for values that extend past their band centers into the callout.
  const coveredBands = Math.floor(values.length / 2);
  const coveredValues =
    side === "left" ? values.slice(0, coveredBands) : values.slice(-coveredBands);
  return {
    ...axis,
    heights: values.map((value) => (value / axis.ceiling) * 100),
    change: from > 0 ? Math.round(measureChange(from, to, "relative")) : undefined,
    calloutSide: side,
    // Leave room if a covered column or its printed value reaches the upper third.
    calloutNeedsRoom: Math.max(...coveredValues) / axis.ceiling >= 2 / 3,
  };
}
