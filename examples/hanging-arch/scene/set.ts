/** Everything on the set is a flat outline pushed back in depth: a prism. The scene and the physics
 * are both built from this list. */
import {
  CURVES,
  type CurveName,
  endFace,
  nth,
  type Outline,
  type Point,
  RADIUS,
  STONES,
  THICKNESS,
} from "./shape";

export interface Prism {
  outline: Outline;
  back: number;
  front: number;
}

/** Low enough that the hanging row, which reaches down to -3.24, clears it. */
export const FLOOR = -3.4;
export const WALL = -0.78;
/** The stone brackets that carry the arch and that the cord hangs from. */
export const BRACKET = { top: -0.14, bottom: -0.5, inner: RADIUS - 0.13, outer: RADIUS + 0.45 };
/** The cord starts below the bracket, as far under its middle as the arch starts above it. */
export const TURN_AXIS = (BRACKET.top + BRACKET.bottom) / 2;
export const HANG = 2 * TURN_AXIS;

export const brackets: Prism[] = [-1, 1].map((side) => ({
  outline: [
    [side * BRACKET.inner, BRACKET.bottom],
    [side * BRACKET.inner, BRACKET.top],
    [side * BRACKET.outer, BRACKET.top],
    [side * BRACKET.outer, BRACKET.bottom],
  ],
  back: WALL - 0.2,
  front: 0.42,
}));

/** The cut stone between a bracket and the first joint. Its corners are inner low, inner high, outer high, outer low. */
export function springer(curve: CurveName, side: -1 | 1): Outline {
  const across = endFace(curve, side) + Math.PI / 2;
  const half = THICKNESS / 2 + 0.015;
  const reach = (sign: number): Point => [
    side * RADIUS + sign * half * Math.cos(across),
    sign * half * Math.sin(across),
  ];
  // `across` points outwards on the left and inwards on the right.
  const [a, b] = [reach(1), reach(-1)];
  const [outer, inner] = Math.abs(a[0]) > Math.abs(b[0]) ? [a, b] : [b, a];
  return [
    [side * (RADIUS - half), BRACKET.top],
    inner,
    outer,
    [side * (Math.abs(outer[0]) + 0.02), BRACKET.top],
  ];
}

const BOARD = 0.05;
const RIB = 0.2;

/** The wooden frame: a board under each stone, two ribs that carry the boards, and posts to the floor. */
export function frame(curve: CurveName): Prism[] {
  const row = CURVES[curve];
  const below = (index: number, along: number, drop: number): Point => {
    const { x, y, angle } = nth(row, index);
    const down = THICKNESS / 2 + drop;
    return [
      x + along * Math.cos(angle) + down * Math.sin(angle),
      y + along * Math.sin(angle) - down * Math.cos(angle),
    ];
  };
  const inner = row.map((_, i) => i).slice(1, STONES - 1);
  const boards = inner.map((i): Prism => {
    const half = nth(row, i).length * 0.36;
    return {
      outline: [
        below(i, -half, BOARD),
        below(i, -half, 0.004),
        below(i, half, 0.004),
        below(i, half, BOARD),
      ],
      back: -0.34,
      front: 0.34,
    };
  });
  const under = (x: number) => {
    let best = nth(row, 0);
    for (const stone of row) if (Math.abs(stone.x - x) < Math.abs(best.x - x)) best = stone;
    return best.y - (THICKNESS / 2 + BOARD + RIB / 2) / Math.cos(best.angle);
  };
  const flat: Prism[] = [];
  for (const depth of [-0.24, 0.24]) {
    const [back, front] = [depth - 0.035, depth + 0.035];
    for (const i of inner.slice(0, -1)) {
      flat.push({
        outline: [
          below(i, 0, BOARD + RIB),
          below(i, 0, BOARD),
          below(i + 1, 0, BOARD),
          below(i + 1, 0, BOARD + RIB),
        ],
        back,
        front,
      });
    }
    for (const x of [-0.56 * RADIUS, 0, 0.56 * RADIUS]) {
      flat.push({
        outline: [
          [x - 0.055, FLOOR - 0.3],
          [x - 0.055, under(x)],
          [x + 0.055, under(x)],
          [x + 0.055, FLOOR - 0.3],
        ],
        back: back - 0.01,
        front: front - 0.01,
      });
    }
    const reach = -nth(row, 2).x - 0.1;
    flat.push({
      outline: [
        [-reach, 0.25],
        [-reach, 0.38],
        [reach, 0.38],
        [reach, 0.25],
      ],
      back: back + 0.06,
      front: front + 0.06,
    });
  }
  return [...boards, ...flat];
}
