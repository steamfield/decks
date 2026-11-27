import { expect, it } from "vitest";
import { valueAxis } from "./value-axis";

const labels = (top: number) => {
  const { ticks, digits } = valueAxis(top);
  return ticks.map((tick) => tick.toFixed(digits));
};

it.each([
  [42, ["0", "10", "20", "30", "40", "50"]],
  [7, ["0", "2", "4", "6", "8"]],
  [50, ["0", "10", "20", "30", "40", "50"]],
  [1234, ["0", "250", "500", "750", "1000", "1250"]],
  [0.9, ["0.0", "0.2", "0.4", "0.6", "0.8", "1.0"]],
  [0.11, ["0.000", "0.025", "0.050", "0.075", "0.100", "0.125"]],
])("gives a largest value of %s at most six nice ticks from zero", (top, ticks) => {
  expect(labels(top)).toEqual(ticks);
  expect(valueAxis(top).ceiling).toBeGreaterThanOrEqual(top);
});

it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("refuses a largest value of %s", (top) => {
  expect(() => valueAxis(top)).toThrow(
    new Error(`A value axis needs a largest value above 0, got ${top}`),
  );
});

it("uses the supplied ticks and the last tick as the ceiling", () => {
  const ticks = [0, 25, 50, 75, 100];
  expect(valueAxis(ticks)).toEqual({ ceiling: 100, ticks, digits: 0 });
});
