/** The shared scale and proportional heights for columns in the order the author supplied. */
import type { Datum } from "../motion-templates/motion-template-props";
import { valueAxis } from "./value-axis";

/**
 * Lays out validated columns and rounds the percentage change from the first to the last.
 *
 * @throws {Error} When the largest value cannot define a positive, finite value axis.
 */
export function columnGrowthLayout(columns: readonly Datum[]) {
  const values = columns.map(({ value }) => value);
  const axis = valueAxis(Math.max(...values));
  const first = values[0] ?? 0;
  const last = values.at(-1) ?? 0;
  const calloutSide = last < first ? "right" : "left";
  // Allow for values that extend past their band centers into the callout.
  const coveredBands = Math.floor(values.length / 2);
  const coveredValues =
    calloutSide === "left" ? values.slice(0, coveredBands) : values.slice(-coveredBands);
  return {
    ...axis,
    heights: values.map((value) => (value / axis.ceiling) * 100),
    change: Math.round(((last - first) / first) * 100),
    calloutSide,
    // Leave room if a covered column or its printed value reaches the upper third.
    calloutNeedsRoom: Math.max(...coveredValues) / axis.ceiling >= 2 / 3,
  };
}
