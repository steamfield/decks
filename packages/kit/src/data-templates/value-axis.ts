/**
 * A value axis that starts at zero: the tick above the largest value and the ticks up to it.
 * Every template that draws lengths against numbers reads its scale here, so the picture and
 * the axis cannot disagree.
 */

/** A zero-based axis. */
export interface ValueAxis {
  /** The top of the axis: the first tick at or above the largest value. */
  readonly ceiling: number;
  /** Every tick from 0 to the ceiling, at most six. */
  readonly ticks: readonly number[];
  /** The fraction digits a tick label needs, so a step of 0.025 prints 0.075 and not 0.08. */
  readonly digits: number;
}

/**
 * The axis for a largest value: steps of 1, 2, 2.5 or 5 times a power of ten, the smallest
 * giving at most five steps. A list supplies the ticks directly, in ascending order from zero.
 *
 * @throws {Error} When `top` is not a finite number above 0, since an axis needs a length.
 */
export function valueAxis(topOrTicks: number | readonly number[]): ValueAxis {
  if (typeof topOrTicks !== "number") {
    const ticks = topOrTicks;
    const ceiling = ticks.at(-1) ?? 0;
    if (!Number.isFinite(ceiling) || ceiling <= 0)
      throw new Error(`A value axis needs a last tick above 0, got ${ceiling}`);
    const digits = Math.max(
      0,
      ...ticks.map((tick) => {
        const [coefficient, exponent] = String(tick).split("e");
        return (coefficient?.split(".")[1]?.length ?? 0) - Number(exponent ?? 0);
      }),
    );
    return { ceiling, ticks, digits };
  }
  const top = topOrTicks;
  if (!Number.isFinite(top) || top <= 0)
    throw new Error(`A value axis needs a largest value above 0, got ${top}`);
  const rough = top / 5;
  const exponent = Math.floor(Math.log10(rough));
  const multiple = [1, 2, 2.5, 5, 10].find((each) => each * 10 ** exponent >= rough) ?? 10;
  const step = multiple * 10 ** exponent;
  const digits = Math.max(0, -exponent + (multiple === 2.5 ? 1 : 0) - (multiple === 10 ? 1 : 0));
  // The epsilon keeps a value that is a whole number of steps from rounding up a step.
  const steps = Math.ceil(top / step - 1e-9);
  return {
    ceiling: steps * step,
    ticks: Array.from({ length: steps + 1 }, (_, index) => index * step),
    digits,
  };
}
