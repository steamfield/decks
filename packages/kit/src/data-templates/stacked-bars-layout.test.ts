/** Checks that stacked blocks and labels use the same scale as the value axis. */
import { expect, it } from "vitest";
import { stackedBarsLayout } from "./stacked-bars-layout";

const segments = [
  { label: "Ferries", values: [5, 20] },
  { label: "Tours", values: [0, 6] },
  { label: "Charters", values: [10, 4] },
];

it("uses the largest group total to set one axis for all the columns", () => {
  const { axis, blocks } = stackedBarsLayout(segments, 2, false);
  expect(axis.ticks).toEqual([0, 10, 20, 30]);
  expect(axis.ceiling).toBe(30);
  expect(blocks[2]?.[1]?.bottom).toBeCloseTo((26 / 30) * 100);
  expect(blocks[2]?.[1]?.height).toBeCloseTo((4 / 30) * 100);
  expect(blocks[2]?.[0]?.height).toBeCloseTo((10 / 30) * 100);
});

it("uses each group's total to bring every normalized stack to 100", () => {
  const { axis, blocks } = stackedBarsLayout(segments, 2, true);
  expect(axis.ticks).toEqual([0, 25, 50, 75, 100]);
  expect(axis.ceiling).toBe(100);
  expect(blocks[0]?.[0]?.height).toBeCloseTo(100 / 3);
  expect(blocks[1]?.[1]?.height).toBe(20);
  const tops = blocks.at(-1) ?? [];
  expect(tops).toHaveLength(2);
  for (const top of tops) expect(top.bottom + top.height).toBeCloseTo(100);
});

it("leaves the next segment resting on the previous one when a group value is zero", () => {
  const { blocks } = stackedBarsLayout(segments, 2, false);
  const previous = blocks[0]?.[0];
  expect(blocks[1]?.[0]).toEqual({ bottom: previous?.height, height: 0 });
  expect(blocks[2]?.[0]?.bottom).toBe(previous?.height);
});

it("starts an uncrowded label at the centre of its block in the last group", () => {
  const { labelTops } = stackedBarsLayout(segments, 2, false);
  expect(labelTops[0]?.[0]).toBeCloseTo(100 - (10 / 30) * 100);
  expect(labelTops[1]?.[1]).toBeCloseTo(100 - (23 / 30) * 100);
});

it("spaces the revealed labels in stack order when the top segments are thin or empty", () => {
  const thin = [90, 7, 2, 1, 0].map((value, index) => ({
    label: `Segment ${index}`,
    values: [value, value],
  }));
  const { labelTops } = stackedBarsLayout(thin, 2, true);
  expect(labelTops.map((tops) => tops.length)).toEqual([1, 2, 3, 4, 5]);
  for (const tops of labelTops) {
    expect(tops.every((y) => y >= 0 && y <= 100)).toBe(true);
    for (const [index, y] of tops.slice(1).entries())
      expect((tops[index] ?? 0) - y).toBeGreaterThanOrEqual(12);
  }
});
