/** The path of a slow camera move: which way each slide goes, its speed, and its turn back. */
import { expect, it } from "vitest";
import { createDrift, type DriftPath, driftFor } from "./index";

const still = { zoom: 1, x: 0, y: 0 };
const across: DriftPath = {
  from: still,
  to: { zoom: 1.1, x: 100, y: -40 },
  seconds: 60,
  easeIn: 4,
  easeOut: 20,
};

it("slides take turns going in and coming out, and no two in a row pan the same way", () => {
  const near = (x: number, y: number) => ({ zoom: 1.05, x, y });
  const moves = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((slide) => driftFor(slide));
  expect(moves.map(({ from, to }) => [from, to])).toEqual([
    [still, near(24, 12)],
    [near(24, 12), still],
    [still, near(-24, 12)],
    [near(-24, 12), still],
    [still, near(-24, -12)],
    [near(-24, -12), still],
    [still, near(24, -12)],
    [near(24, -12), still],
    [still, near(24, 12)],
  ]);
  const pans = moves.map(({ from, to }) => `${to.x - from.x}, ${to.y - from.y}`);
  for (const [slide, pan] of pans.slice(1).entries()) expect(pan).not.toBe(pans[slide]);
});

it.each([
  [{}, 3, 45],
  [{ seconds: 20 }, 1, 15],
  [{ easeIn: 40 }, 40, 20],
  [{ easeOut: 60 }, 0, 60],
  [{ seconds: 20, easeIn: 0, easeOut: 2 }, 0, 2],
  [{ seconds: 0.9, easeIn: 0.3 }, 0.3, 0.9 - 0.3],
])("gives %o eases that fit its time", (range, easeIn, easeOut) => {
  const path = driftFor(1, range);
  expect(path).toMatchObject({ easeIn, easeOut });
  expect(createDrift(path)(path.seconds)).toEqual(path.to);
});

it("a range sets how far the move goes and how long it takes", () => {
  const range = {
    wide: 0.98,
    close: 1.02,
    pan: [10, 0],
    seconds: 30,
    easeIn: 1,
    easeOut: 9,
  } as const;
  expect(driftFor(2, range)).toEqual({
    from: { zoom: 1.02, x: 10, y: 0 },
    to: { zoom: 0.98, x: 0, y: 0 },
    seconds: 30,
    easeIn: 1,
    easeOut: 9,
  });
});

it.each([
  [{ easeIn: Number.NaN }, "Drift easeIn must be 0 or more seconds, got NaN"],
  [{ easeOut: Number.NaN }, "Drift easeOut must be 0 or more seconds, got NaN"],
])("names the ease that was given when it can't be used (%o)", (range, message) => {
  expect(() => createDrift(driftFor(1, range))).toThrow(new Error(message));
});

it("goes from one pose to the other, turns back, and sets off again", () => {
  const poseAt = createDrift(across);
  expect([0, 60, 120, 180].map(poseAt)).toEqual([across.from, across.to, across.from, across.to]);
});

it("gets up to speed, holds it, and slows down to arrive, in both directions", () => {
  const poseAt = createDrift(across);
  /** Pixels covered in the second that ends at `seconds`. */
  const speed = (seconds: number) => Math.abs(poseAt(seconds).x - poseAt(seconds - 1).x);
  // 60 seconds less half of each ramp is 48 seconds at full speed.
  const full = 100 / 48;
  for (const start of [0, 60]) {
    const speeds = [1, 2, 3, 4, 5, 20, 40].map((seconds) => speed(start + seconds));
    expect(speeds.slice(0, 4)).toEqual(speeds.slice(0, 4).toSorted((a, b) => a - b));
    expect(speeds[0]).toBeLessThan(full / 5);
    for (const steady of speeds.slice(4)) expect(steady).toBeCloseTo(full, 6);
    const arriving = [41, 45, 50, 55, 60].map((seconds) => speed(start + seconds));
    expect(arriving).toEqual(arriving.toSorted((a, b) => b - a));
    expect(arriving.at(-1)).toBeLessThan(full / 50);
  }
});

it("can set off and stop without easing", () => {
  const poseAt = createDrift({ ...across, easeIn: 0, easeOut: 0 });
  expect(poseAt(15).x).toBeCloseTo(25, 6);
  expect(poseAt(105).x).toBeCloseTo(25, 6);
});

it.each([
  [{ from: { zoom: 0, x: 0, y: 0 } }, "Drift from.zoom must be above 0, got 0"],
  [{ to: { zoom: 1, x: Number.NaN, y: 0 } }, "Drift to.x must be a number, got NaN"],
  [{ seconds: 0 }, "Drift seconds must be above 0, got 0"],
  [{ easeIn: -1 }, "Drift easeIn must be 0 or more seconds, got -1"],
  [
    { easeIn: 30, easeOut: 31 },
    "Drift easeIn and easeOut must fit in its 60 seconds, got 30 and 31",
  ],
])("rejects %o", (change, message) => {
  expect(() => createDrift({ ...across, ...change })).toThrow(new Error(message));
});
