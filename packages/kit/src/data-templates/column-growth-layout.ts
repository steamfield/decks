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
  return {
    ...axis,
    heights: values.map((value) => (value / axis.ceiling) * 100),
    change: Math.round(((last - first) / first) * 100),
  };
}
