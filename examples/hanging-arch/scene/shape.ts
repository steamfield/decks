/**
 * The two curves the stones can follow, and the stones cut to fit them. Units are metres, seen from
 * the front: x to the right, y up, and the arch springs from y = 0.
 *
 * A curve is a row of straight stones between joints. In the hanging one, each stone pivots at its
 * joints, so its slope follows from the weight below it and one unknown, the sideways pull.
 */
export const STONES = 21;
export const RADIUS = 2.5;
export const THICKNESS = 0.08 * RADIUS;
export const DEPTH = 0.62;

/** An item the list is known to have. */
export function nth<T>(list: ArrayLike<T>, index: number): T {
  const item = list[index];
  if (item === undefined) throw new Error(`Nothing at ${index} in a list of ${list.length}`);
  return item;
}

export type Point = [number, number];
/** The four corners of a block seen from the front. */
export type Outline = [Point, Point, Point, Point];

export interface Stone {
  /** Middle of the stone, and the angle it leans at. */
  x: number;
  y: number;
  angle: number;
  length: number;
  /** How far each end face leans away from square, in radians. Positive makes the outside longer. */
  left: number;
  right: number;
}

export type CurveName = "circle" | "chain";

function stonesOnSlopes(slopes: number[], ends: [number, number]): Stone[] {
  const run = slopes.reduce((sum, slope) => sum + Math.cos(slope), 0);
  const length = (2 * RADIUS) / run;
  const lean = [
    ends[0],
    ...slopes.slice(1).map((slope, i) => (nth(slopes, i) - slope) / 2),
    ends[1],
  ];
  let x = -RADIUS;
  let y = 0;
  return slopes.map((angle, i) => {
    const stone = {
      x: x + (length / 2) * Math.cos(angle),
      y: y + (length / 2) * Math.sin(angle),
      angle,
      length,
      left: nth(lean, i),
      right: nth(lean, i + 1),
    };
    x += length * Math.cos(angle);
    y += length * Math.sin(angle);
    return stone;
  });
}

const hangingSlopes = (pull: number) =>
  Array.from({ length: STONES }, (_, i) => Math.atan(((STONES - 1) / 2 - i) / pull));

/** The sideways pull, in stone weights, that makes the hanging row as deep as it is half wide. */
function pullForHalfSpan(): number {
  let low = 0.1;
  let high = 50;
  for (let i = 0; i < 60; i++) {
    const pull = (low + high) / 2;
    const top = nth(stonesOnSlopes(hangingSlopes(pull), [0, 0]), (STONES - 1) / 2).y;
    if (top > RADIUS) low = pull;
    else high = pull;
  }
  return (low + high) / 2;
}

const wedge = Math.PI / STONES;

export const CURVES: Record<CurveName, Stone[]> = {
  circle: stonesOnSlopes(
    Array.from({ length: STONES }, (_, i) => Math.PI / 2 - (i + 0.5) * wedge),
    [wedge / 2, wedge / 2],
  ),
  chain: stonesOnSlopes(hangingSlopes(pullForHalfSpan()), [0, 0]),
};

/** The four corners of a stone seen from the front, about its middle: inside left first, clockwise. */
export function corners(stone: Stone, thickness = THICKNESS): Outline {
  const half = stone.length / 2;
  const up = thickness / 2;
  const left = up * Math.tan(stone.left);
  const right = up * Math.tan(stone.right);
  return [
    [-half + left, -up],
    [-half - left, up],
    [half + right, up],
    [half - right, -up],
  ];
}

/** Where the row meets its support: the slope of the first and the last joint. */
export function endFace(name: CurveName, side: -1 | 1): number {
  const [first, last] = [nth(CURVES[name], 0), nth(CURVES[name], STONES - 1)];
  return side < 0 ? first.angle + first.left : last.angle - last.right;
}
