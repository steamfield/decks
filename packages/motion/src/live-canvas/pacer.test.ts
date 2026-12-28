import { expect, it } from "vitest";
import { createPacer } from "./pacer";

const MOST = 2560 * 1440;
const FEWEST = 1280 * 720;
/** The share of the pixels left at 0.75 of each side, and at 0.75 of that. */
const ONE_STEP = 0.5625;
const TWO_STEPS = 0.31640625;

/** A pacer on a screen of `available` pixels, and what it said was hopeless. */
function watch(available: number) {
  const hopeless: string[] = [];
  const pacer = createPacer((cause) => hopeless.push(cause.message));
  let screen = available;
  const frames = (count: number, elapsed: number) => {
    for (let i = 0; i < count; i++) {
      pacer.pixels(screen);
      pacer.frame(elapsed);
    }
  };
  return {
    frames,
    /** Plays whole samples: 40 frames, or 1.5 seconds of slower ones. */
    samples: (count: number, elapsed: number) =>
      frames(count * Math.min(40, Math.ceil(1500 / elapsed)), elapsed),
    enlarge: (larger: number) => {
      screen = larger;
    },
    drawn: () => pacer.pixels(screen),
    hopeless,
  };
}

it.each([
  ["all of a small window", 1000 * 500, 1000 * 500],
  ["all of the largest picture", MOST, MOST],
  ["no more than the largest picture on a 5K screen", 5120 * 2880, MOST],
])("draws %s to begin with", (_name, available, drawn) => {
  expect(watch(available).drawn()).toBe(drawn);
});

// Each entry is a number of samples and the milliseconds a frame takes in them.
it.each([
  ["21 ms a frame is fast enough", [[10, 21]], MOST],
  ["one slow sample is a slide loading", [[1, 30]], MOST],
  [
    "slow samples around a fast one don't add up",
    [
      [1, 30],
      [1, 16],
      [1, 30],
    ],
    MOST,
  ],
  ["two slow samples in a row try a smaller picture", [[2, 22]], MOST * ONE_STEP],
  [
    "a smaller picture that helps is kept",
    [
      [2, 30],
      [10, 20],
    ],
    MOST * ONE_STEP,
  ],
  [
    "one that doesn't help is undone, and no other is tried",
    [
      [2, 30],
      [10, 30],
    ],
    MOST,
  ],
  [
    "one that helps and is still slow gets smaller",
    [
      [2, 60],
      [2, 40],
    ],
    MOST * TWO_STEPS,
  ],
])("%s", (_name, played, drawn) => {
  const { samples, drawn: pixels, hopeless } = watch(MOST);
  for (const [count = 0, elapsed = 0] of played) samples(count, elapsed);
  expect(pixels()).toBe(drawn);
  expect(hopeless).toEqual([]);
});

it("never draws less than the smallest picture", () => {
  const { samples, drawn, hopeless } = watch(MOST);
  for (const elapsed of [120, 96, 76, 60, 48, 38, 30]) samples(2, elapsed);
  expect(drawn()).toBe(FEWEST);
  expect(hopeless).toEqual([]);
});

it.each([
  ["over 125 ms a frame at the smallest size", FEWEST, [[10, 180]], [180]],
  ["over 125 ms where a smaller picture doesn't help", MOST, [[10, 200]], [200]],
  ["two gaps in a row, which is a machine without a GPU", MOST, [[2, 1600]], [1600]],
  ["not at 125 ms a frame", FEWEST, [[10, 125]], []],
  ["not after one long gap", MOST, [[1, 9000]], []],
  [
    "not after two gaps with frames between them",
    MOST,
    [
      [1, 9000],
      [1, 16],
      [1, 9000],
    ],
    [],
  ],
])("gives up once: %s", (_name, available, played, paces) => {
  const { samples, hopeless } = watch(available);
  for (const [count = 0, elapsed = 0] of played) samples(count, elapsed);
  expect(hopeless).toEqual(
    paces.map((pace) => `A frame takes ${pace} ms here, too slow to watch.`),
  );
});

it("gives back the pixels a trial took when the window grows in the middle of it", () => {
  const { samples, enlarge, drawn } = watch(MOST / 2);
  samples(2, 30);
  expect(drawn()).toBe((MOST / 2) * ONE_STEP);
  enlarge(MOST);
  expect(drawn()).toBe(MOST);
});

it("measures again when a larger window makes more pixels available", () => {
  const { samples, enlarge, drawn } = watch(MOST / 2);
  samples(3, 30);
  expect(drawn()).toBe(MOST / 2);
  enlarge(MOST);
  samples(2, 30);
  expect(drawn()).toBe(MOST * ONE_STEP);
});
