/** Numeric checks for the Mekko geometry and the shares it prints. */
import { expect, it } from "vitest";
import { mekkoLayout } from "./mekko-layout";

it("allocates all of the plot width in proportion to the column totals", () => {
  const columns = mekkoLayout([
    [40, 20],
    [1, 2],
    [8, 7],
    [10, 2],
    [4, 6],
  ]);
  expect(columns.map(({ total }) => total)).toEqual([60, 3, 15, 12, 10]);
  expect(columns.map(({ left }) => left)).toEqual([0, 60, 63, 78, 90]);
  expect(columns.map(({ width }) => width)).toEqual([60, 3, 15, 12, 10]);
  expect(columns.reduce((sum, { width }) => sum + width, 0)).toBe(100);
});

it("fills every column with its own mix, rounding only the shares it prints", () => {
  const columns = mekkoLayout([
    [1, 2],
    [34, 66],
  ]);
  expect(columns.map(({ cells }) => cells.map(({ share }) => share))).toEqual([
    [33, 67],
    [34, 66],
  ]);
  for (const { cells } of columns) {
    let top = 0;
    for (const { bottom, height } of cells) {
      expect(bottom).toBeCloseTo(top, 10);
      top += height;
    }
    expect(top).toBeCloseTo(100, 10);
  }
  expect(columns[0]?.cells[0]?.height).toBeCloseTo(100 / 3, 10);
});

it("closes the stack around a zero cell", () => {
  const [column] = mekkoLayout([
    [20, 0, 80],
    [40, 20, 40],
  ]);
  expect(column?.cells).toEqual([
    { bottom: 0, height: 20, share: 20 },
    { bottom: 20, height: 0, share: 0 },
    { bottom: 20, height: 80, share: 80 },
  ]);
});

it("keeps the geometry of a column whose width is less than a whole percent", () => {
  const [wide, narrow] = mekkoLayout([
    [998, 1],
    [0.25, 0.75],
  ]);
  expect(wide?.cells[1]?.height).toBeCloseTo(100 / 999, 10);
  expect(narrow).toEqual({
    left: 99.9,
    width: 0.1,
    total: 1,
    cells: [
      { bottom: 0, height: 25, share: 25 },
      { bottom: 25, height: 75, share: 75 },
    ],
  });
});

it("keeps clustered cell edges in segment order at either end of the plot", () => {
  const columns = mekkoLayout([
    [1, 1, 1, 97],
    [97, 1, 1, 1],
  ]);
  expect(columns.map(({ cells }) => cells.map(({ bottom }) => bottom))).toEqual([
    [0, 1, 2, 3],
    [0, 97, 98, 99],
  ]);
});
