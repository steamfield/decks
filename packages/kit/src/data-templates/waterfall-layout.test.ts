/** Checks the running totals and geometry a waterfall draws. */
import { expect, it } from "vitest";
import { waterfallLayout } from "./waterfall-layout";

it("places a fall and the next rise against their respective running totals", () => {
  expect(waterfallLayout(100, [-60, 30])).toEqual({
    ceiling: 100,
    ticks: [0, 20, 40, 60, 80, 100],
    digits: 0,
    end: 70,
    steps: [
      { bottom: 0, height: 100 },
      { bottom: 40, height: 60, rising: false },
      { bottom: 40, height: 30, rising: true },
      { bottom: 0, height: 70 },
    ],
    driver: 0,
  });
});

it("fills the plot at its highest running total even when the tick ceiling is higher", () => {
  const layout = waterfallLayout(36, [36, -63]);
  expect(layout.ceiling).toBe(80);
  expect(layout.end).toBe(9);
  expect(layout.driver).toBe(1);
  expect(layout.steps).toEqual([
    { bottom: 0, height: 50 },
    { bottom: 50, height: 50, rising: true },
    { bottom: 12.5, height: 87.5, rising: false },
    { bottom: 0, height: 12.5 },
  ]);
});

it("keeps the first change when absolute values tie", () => {
  expect(waterfallLayout(80, [20, -20]).driver).toBe(0);
});

it("allows an exact zero total and a rise from zero", () => {
  expect(waterfallLayout(80, [-80]).steps.at(-1)).toEqual({ bottom: 0, height: 0 });
  expect(waterfallLayout(80, [-80, 40]).steps[2]).toEqual({
    bottom: 0,
    height: 50,
    rising: true,
  });
});

it.each([
  [0.3, [-0.1, -0.2]],
  [0.01, [0.09, -0.1]],
  [0.1, [0.2, -0.3]],
])("returns to zero when decimal changes cancel an opening total of %s", (start, changes) => {
  const { end, steps } = waterfallLayout(start, changes);
  expect(end).toBe(0);
  expect(steps[2]?.bottom).toBe(0);
});

it("rejects a further loss after the total reaches zero", () => {
  expect(() => waterfallLayout(0.1, [-0.1, -1e-17])).toThrow(
    new Error("waterfall changes[1].value must keep the running total at least 0, got -1e-17"),
  );
});

it("names the first change that actually takes the total below zero", () => {
  expect(() => waterfallLayout(0.3, [-0.1, -0.201, 1])).toThrow(
    new Error("waterfall changes[1].value must keep the running total at least 0, got -0.201"),
  );
});
