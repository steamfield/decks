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

it("gets from one slide's move onto the next without a jump, and then follows it", () => {
  const camera = createCamera();
  camera.follow(driftFor(1));
  const [left] = run(camera, 10).slice(-1);
  const next = driftFor(4);
  camera.follow(next);
  expect(camera.step(0)).toEqual(left);
  const joining = run(camera, 2.2).map(({ x }) => x);
  const jumps = joining.slice(1).map((x, k) => Math.abs(x - (joining[k] ?? x)));
  // 30 pixels over 2.2 seconds: a frame is at most a few hundredths of the way.
  expect(Math.max(...jumps)).toBeLessThan(2);
  const arrived = run(camera, 57.8).at(-1);
  expect(arrived?.zoom).toBeCloseTo(next.to.zoom, 6);
  expect(arrived?.x).toBeCloseTo(next.to.x, 6);
});

it("starts the slide's move over with no catching up when it takes over from a still", () => {
  const camera = createCamera();
  camera.follow(driftFor(1));
  run(camera, 30);
  const next = driftFor(4);
  camera.follow(next);
  camera.land();
  expect(camera.step(0)).toEqual(next.from);
});

it("comes to rest on the slide as it is laid out when nothing may drift", () => {
  const camera = createCamera();
  camera.follow(driftFor(2));
  run(camera, 5);
  camera.follow(undefined);
  expect(run(camera, 3).at(-1)).toEqual({ zoom: 1, x: 0, y: 0 });
});
