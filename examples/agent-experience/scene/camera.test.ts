import { driftFor } from "@steamfield/decks/motion";
import { expect, it } from "vitest";
import { type Camera, createCamera } from "./camera";

/** Runs the camera for `seconds` in frames, and returns where it was on each. */
function run(camera: Camera, seconds: number) {
  return Array.from({ length: Math.round(seconds / 0.05) }, () => camera.step(0.05));
}

it("is where the slide's move starts on the first frame of the talk", () => {
  const camera = createCamera();
  const path = driftFor(2);
  camera.follow(path);
  expect(camera.step(0)).toEqual(path.from);
});

it.each([1, 5, 20, 45, 90])(
  "moves no faster than a slide's own move when slides change every %i seconds",
  (held) => {
    const own = createCamera();
    own.follow(driftFor(1));
    const fastest = (poses: { zoom: number; x: number; y: number }[], key: "zoom" | "x" | "y") =>
      Math.max(...poses.slice(1).map((pose, k) => Math.abs(pose[key] - (poses[k]?.[key] ?? 0))));
    const alone = run(own, 60);
    const camera = createCamera();
    const talk = Array.from({ length: 9 }, (_, k) => {
      camera.follow(driftFor(k + 1));
      return run(camera, held);
    }).flat();
    for (const key of ["zoom", "x", "y"] as const)
      expect(fastest(talk, key)).toBeLessThanOrEqual(fastest(alone, key) + 1e-9);
  },
);

it("heads the other way from where the last slide got to, and turns back at the end", () => {
  const camera = createCamera();
  camera.follow(driftFor(1));
  const left = run(camera, 20).at(-1)?.zoom ?? 0;
  camera.follow(driftFor(2));
  const out = run(camera, 60).map(({ zoom }) => zoom);
  expect(out[0]).toBeCloseTo(left, 3);
  const end = out.indexOf(Math.min(...out));
  expect(out[end]).toBeCloseTo(1, 4);
  expect(end).toBeGreaterThan(0);
  expect(out.at(-1)).toBeGreaterThan(1.01);
  expect(Math.max(...out)).toBeLessThanOrEqual(1.05);
});

it("goes on from where the still is when it takes over from one, to where the slide was headed", () => {
  const camera = createCamera();
  const path = driftFor(1);
  camera.follow(path);
  const still = { zoom: 1.01, x: 5, y: 2 };
  camera.land(still);
  expect(camera.step(0)).toEqual(still);
  // The still is a sixth of the way down, so five sixths of the minute are left.
  const arrived = run(camera, 50).at(-1);
  expect(arrived?.zoom).toBeCloseTo(path.to.zoom, 6);
  expect(arrived?.y).toBeCloseTo(path.to.y, 6);
});

it("comes to rest on the slide as it is laid out when nothing may drift", () => {
  const camera = createCamera();
  camera.follow(driftFor(2));
  run(camera, 5);
  camera.follow(undefined);
  expect(run(camera, 3).at(-1)).toEqual({ zoom: 1, x: 0, y: 0 });
});
