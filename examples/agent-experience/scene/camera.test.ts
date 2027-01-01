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
  const before = run(camera, 10).slice(-1);
  const next = driftFor(4);
  camera.follow(next);
  const joining = [...before, ...run(camera, 2.2)];
  // 30 pixels over 2.2 seconds: a frame is at most a few hundredths of the way.
  for (const [frame, pose] of joining.slice(1).entries()) {
    expect(Math.abs(pose.x - (joining[frame]?.x ?? 0))).toBeLessThan(2);
    expect(Math.abs(pose.y - (joining[frame]?.y ?? 0))).toBeLessThan(2);
    expect(Math.abs(pose.zoom - (joining[frame]?.zoom ?? 0))).toBeLessThan(0.005);
  }
  const arrived = run(camera, 57.8).at(-1);
  expect(arrived?.zoom).toBeCloseTo(next.to.zoom, 6);
  expect(arrived?.x).toBeCloseTo(next.to.x, 6);
});

it("goes on from where the still is when it takes over from one, to where the slide was headed", () => {
  const camera = createCamera();
  const path = driftFor(1);
  camera.follow(path);
  const still = { zoom: 1.01, x: 5, y: 2 };
  camera.land(still);
  expect(camera.step(0)).toEqual(still);
  const arrived = run(camera, 60).at(-1);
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
