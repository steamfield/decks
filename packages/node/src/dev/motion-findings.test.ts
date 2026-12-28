/** Boundary cases for the motion report. */
import { expect, it } from "vitest";
import { motionFindings } from "./motion-findings";
import type { MotionTrack, Pose, StepTrace } from "./motion-trace";

function pose(time: number, y: number): Pose {
  return {
    time,
    x: 10,
    y,
    width: 20,
    height: 20,
    opacity: 1,
    color: "red",
    stroke: "",
    shape: "",
    clip: "",
    text: "",
    lines: [],
  };
}
function track(id: number, start: number): MotionTrack {
  return {
    id,
    label: `bar ${id}`,
    ancestors: [],
    group: 0,
    start,
    stop: start + 34,
    path: [pose(-1, 0), pose(start, 20), pose(start + 17, 40), pose(start + 34, 60)],
  };
}
const step: StepTrace = {
  from: { slide: 1, click: 0 },
  to: { slide: 1, click: 1 },
  transition: "none",
  span: 300,
  tracks: [],
  surfaces: [],
  overlaps: [],
};
function kinds(change: Partial<StepTrace>) {
  return motionFindings({ ...step, ...change }).map((f) => f.kind);
}
it("distinguishes an empty click from an unmeasured drawing or an arrival", () => {
  expect(kinds({})).toEqual(["still"]);
  expect(kinds({ surfaces: ["canvas"] })).toEqual([]);
  expect(kinds({ from: step.to })).toEqual([]);
});
it("allows one third of travel per frame and flags a larger vertical jump", () => {
  const bar = track(1, 17);
  expect(kinds({ tracks: [bar] })).toEqual([]);
  bar.path[1] = pose(17, 21);
  expect(motionFindings({ ...step, tracks: [bar] })).toEqual([
    expect.objectContaining({ kind: "jump", elements: ["bar 1"], start: 0, stop: 17 }),
  ]);
});
it("allows 1500 ms forward and 300 ms Back, each measured to a tick", () => {
  const tracks = [track(1, 17)];
  const back = { from: step.to, to: step.from, tracks };
  expect(kinds({ tracks, span: 1517 })).toEqual([]);
  expect(kinds({ tracks, span: 1534 })).toEqual(["long"]);
  expect(kinds({ ...back, span: 317 })).toEqual([]);
  expect(kinds({ ...back, span: 334 })).toEqual(["slow-back"]);
});
it("lets every mark start together on Back", () => {
  const tracks = [track(1, 17), track(2, 17), track(3, 17)];
  expect(kinds({ tracks, span: 300 })).toEqual(["together"]);
  expect(kinds({ from: step.to, to: step.from, tracks, span: 300 })).toEqual([]);
});
it("reports three simultaneous starts after a blank lead-in", () => {
  const tracks = [track(1, 217), track(2, 217), track(3, 234)];
  expect(kinds({ tracks })).toEqual(["delay", "together"]);
  expect(kinds({ tracks: [track(1, 200), ...tracks] })).toEqual([]);
});
it("distinguishes an immediate pose change from a slide cut", () => {
  const bar = { ...track(1, 0), stop: 0, path: [pose(-1, 0), pose(0, 40)] };
  expect(kinds({ tracks: [bar] })).toEqual(["same-time", "jump"]);
  expect(kinds({ tracks: [bar], to: { slide: 2, click: 0 } })).toEqual([]);
  expect(kinds({ tracks: [bar], transition: "snapshot" })).toEqual([]);
});
it("leaves a caption that changes at once beside a canvas alone", () => {
  const caption = { ...track(1, 0), stop: 0, path: [pose(-1, 0), { ...pose(0, 0), text: "Next" }] };
  expect(kinds({ tracks: [caption] })).toEqual(["same-time"]);
  expect(kinds({ tracks: [caption], surfaces: ["canvas"] })).toEqual([]);
});

it("groups simultaneous line collisions and leaves settled title styling out of the opening", () => {
  const overlaps = [
    { start: 17, stop: 83, elements: ["cost", "total"] },
    { start: 50, stop: 100, elements: ["cost", "date"] },
    { start: 50, stop: 333, elements: ["title", "subtitle"] },
  ];
  const trace = { ...step, from: step.to, overlaps };
  expect(motionFindings(trace)).toEqual([
    expect.objectContaining({
      kind: "overlap",
      start: 17,
      stop: 100,
      elements: ["cost", "total", "date"],
    }),
  ]);
});

it("checks a live change for a late start and exempts only snapshots", () => {
  const tracks = [track(1, 217)];
  expect(kinds({ tracks, transition: "live" })).toEqual(["delay"]);
  expect(kinds({ tracks, transition: "snapshot" })).toEqual([]);
});
