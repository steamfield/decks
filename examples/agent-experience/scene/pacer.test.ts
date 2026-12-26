import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPacer, type Pacer } from "./pacer";

let pacer: Pacer;
let gaveUp: string[];
beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => {});
  gaveUp = [];
  pacer = createPacer((cause) => gaveUp.push(cause.message));
  return () => vi.restoreAllMocks();
});

/** Draws for a while on a screen `native` pixels wide, at the pace a picture of that width takes. */
function draw(native: number, pace: (width: number) => number, frames = 1000) {
  for (let k = 0; k < frames; k++) pacer.frame(pace(pacer.width(native)));
  return pacer.width(native);
}

describe("how wide the room is drawn", () => {
  it("is every pixel there is while frames come on time, up to 2560", () => {
    expect(draw(1920, () => 16)).toBe(1920);
    expect(draw(3840, () => 16)).toBe(2560);
  });

  it("follows a window that grows", () => {
    expect(draw(1100, () => 16)).toBe(1100);
    expect(draw(1920, () => 16)).toBe(1920);
  });

  it("steps down until frames come on time", () => {
    expect(draw(2560, (width) => width ** 2 / 145_000)).toBe(1440);
  });

  it("goes back up when a smaller picture is no faster, as on a 30 Hz projector", () => {
    expect(draw(1920, () => 33)).toBe(1920);
    expect(gaveUp).toEqual([]);
  });

  it.each([
    { when: "after settling", frames: 1000 },
    { when: "while trying a smaller picture", frames: 100 },
  ])("is worked out again when the window grows $when", ({ frames }) => {
    const pace = (width: number) => width ** 2 / 75_000;
    draw(1366, pace, frames);
    expect(draw(2560, pace)).toBe(1280);
  });

  it("stops at 1280 however slow the frames are", () => {
    expect(draw(2560, (width) => width ** 2 / 30_000)).toBe(1280);
    expect(gaveUp).toEqual([]);
  });
});

describe("giving up", () => {
  it("happens once, when the smallest picture is too slow to watch", () => {
    draw(2560, (width) => width ** 2 / 10_000);
    expect(gaveUp).toEqual(["The room takes 164 ms to draw a frame here."]);
  });

  it("happens when a smaller picture is not enough faster and the larger one is too slow", () => {
    draw(1440, (width) => (width > 1280 ? 140 : 120));
    expect(gaveUp).toEqual(["The room takes 140 ms to draw a frame here."]);
  });

  it("happens after two frames in a row of over a second and a half", () => {
    draw(1920, () => 4000, 2);
    expect(gaveUp).toEqual(["The room takes 4000 ms to draw a frame here."]);
  });

  it("does not happen after one long gap, as when a hidden window comes back", () => {
    pacer.frame(60_000);
    expect(draw(1920, () => 16)).toBe(1920);
    pacer.frame(60_000);
    expect(gaveUp).toEqual([]);
  });

  it("happens when frames are too slow at any size", () => {
    draw(2560, () => 250);
    expect(gaveUp).toEqual(["The room takes 250 ms to draw a frame here."]);
  });
});
