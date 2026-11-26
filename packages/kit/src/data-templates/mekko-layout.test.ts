/** Numeric checks for the Mekko geometry and the shares it prints. */
import { expect, it } from "vitest";
import { mekkoAnnotations, mekkoLayout } from "./mekko-layout";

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

const metrics = {
  width: 500,
  height: 500,
  nameHeight: 40,
  shareWidth: 100,
  shareHeight: 40,
  captionCentres: [],
};
const firstCell = { column: 0, segment: 0 };

it("keeps separated names level with their cells and leaves out leader lines", () => {
  const columns = mekkoLayout([
    [30, 40, 30],
    [30, 40, 30],
  ]);
  const { labelCentres, segmentLeaders } = mekkoAnnotations(columns, firstCell, metrics);
  expect(labelCentres).toEqual([15, 50, 85]);
  expect(segmentLeaders.trim()).toBe("");
});

it("spreads close names by the measured line height and connects them to their cells", () => {
  const columns = mekkoLayout([
    [25, 25, 25, 25],
    [1, 1, 1, 97],
  ]);
  const { labelCentres, segmentLeaders } = mekkoAnnotations(columns, firstCell, {
    ...metrics,
    height: 200,
  });
  expect(labelCentres).toEqual([11, 33, 55, 77]);
  expect(segmentLeaders.trim()).toBe("M0 99.5 L82 89 M0 98.5 L82 67 M0 97.5 L82 45");
});

it("clamps the top name inside the plot while reserving space for the ones below it", () => {
  const columns = mekkoLayout([
    [25, 25, 25, 25],
    [97, 1, 1, 1],
  ]);
  expect(mekkoAnnotations(columns, firstCell, metrics).labelCentres).toEqual([48.5, 65, 79, 93]);
});

const thinCells = [
  [99, 1],
  [1, 99],
];
const narrowEdges = [
  [1, 4],
  [45, 45],
  [1, 4],
];

it.each([
  { side: "inside", values: thinCells, column: 0, segment: 0, x: 25, y: 49.5 },
  { side: "above", values: thinCells, column: 1, segment: 0, x: 75, y: 1 },
  { side: "below", values: thinCells, column: 0, segment: 1, x: 25, y: 99 },
  { side: "right", values: narrowEdges, column: 0, segment: 0, x: 5, y: 10 },
  { side: "left", values: narrowEdges, column: 2, segment: 0, x: 95, y: 10 },
])(
  "places a share $side its cell when measured against the plot",
  ({ side, values, column, segment, x, y }) => {
    const { callout } = mekkoAnnotations(mekkoLayout(values), { column, segment }, metrics);
    expect(callout).toEqual({ side, x, y });
  },
);

it("connects displaced captions once the current column count has been measured", () => {
  const columns = mekkoLayout([
    [75, 15],
    [5, 5],
  ]);
  const layout = (captionCentres: number[]) =>
    mekkoAnnotations(columns, firstCell, { ...metrics, captionCentres });
  expect(layout([42]).captionLeaders).toBe("");
  expect(layout([45, 95]).captionLeaders).toBe("");
  expect(layout([42, 98]).captionLeaders).toBe("M45 0 L42 100 M95 0 L98 100");
});
