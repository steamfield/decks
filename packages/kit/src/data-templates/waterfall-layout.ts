/** The running totals and column geometry for a waterfall. */
import { invalid } from "./validate";
import { valueAxis } from "./value-axis";

/**
 * Places every waterfall column on the same zero-based axis and identifies its largest change.
 *
 * @throws When a change takes the running total below zero or the peak cannot define an axis.
 */
export function waterfallLayout(start: number, changes: readonly number[]) {
  let end = start;
  let peak = start;
  let driver = 0;
  let largest = 0;
  const deltas = changes.map((change, index) => {
    const before = end;
    end += change;
    // Decimal cancellation can leave a residue on either side of zero.
    if (before > 0 && change < 0 && Math.abs(end) <= peak * Number.EPSILON) end = 0;
    if (end < 0)
      invalid("waterfall", `changes[${index}].value`, "keep the running total at least 0", change);
    peak = Math.max(peak, end);
    const magnitude = Math.abs(change);
    if (magnitude > largest) {
      largest = magnitude;
      driver = index;
    }
    return { bottom: Math.min(before, end), height: Math.abs(end - before), rising: change > 0 };
  });

  const axis = valueAxis(peak);
  // With no axis ticks, the largest running total can use the plot's full height.
  const percent = (value: number) => (value / peak) * 100;
  const steps: { bottom: number; height: number; rising?: boolean }[] = [
    { bottom: 0, height: percent(start) },
    ...deltas.map(({ bottom, height, rising }) => ({
      bottom: percent(bottom),
      height: percent(height),
      rising,
    })),
    { bottom: 0, height: percent(end) },
  ];
  return { ...axis, end, steps, driver };
}
