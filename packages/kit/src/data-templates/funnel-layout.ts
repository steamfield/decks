/** Proportional bar widths and step retention for a funnel. */

/** Lays out validated stage values and reports the index of the earliest lowest retention. */
export function funnelLayout(stages: readonly number[]) {
  const first = stages[0] ?? 1;
  const widths = stages.map((value) => (value / first) * 100);
  let worst = 1;
  let lowest = 1;
  const rates = stages.slice(1).map((value, index) => {
    const ratio = value / (stages[index] ?? first);
    // Compare unrounded rates, allowing for division noise on an exact decimal tie.
    if (lowest - ratio > lowest * Number.EPSILON) {
      lowest = ratio;
      worst = index + 1;
    }
    const percent = ratio * 100;
    // A half percent can land just below its rounding boundary in binary arithmetic.
    return Math.round(percent + percent * Number.EPSILON);
  });
  return { widths, rates, worst };
}
