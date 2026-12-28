/** What the measurements mean for one picture of a stressed slide. */
import { describe, expect, it } from "vitest";
import {
  type Answer,
  canvasAnswer,
  drawingNote,
  emptiedAnswer,
  movementNote,
  pressedAnswer,
  type SlideLook,
  slideAnswer,
} from "./stress-answer";

const crash = "Slide 4 (slides/4.mdx) failed to render: No model to draw";
const lostContext = "the canvas is on the slide with a lost context";

describe("the answer a canvas gives by itself", () => {
  it.each([
    [
      "is blank with the message when the slide threw, whatever the canvas shows",
      { crash, lost: true, drawing: "picture" },
      { answer: "blank", detail: crash },
    ],
    [
      "is blank for a lost context, although Chrome draws an icon in its place",
      { crash: undefined, lost: true, drawing: "picture" },
      { answer: "blank", detail: lostContext },
    ],
    [
      "is live for a picture",
      { crash: undefined, lost: false, drawing: "picture" },
      { answer: "live" },
    ],
    [
      "is left open for a single colour",
      { crash: undefined, lost: false, drawing: "flat" },
      undefined,
    ],
    ["is left open for nothing", { crash: undefined, lost: false, drawing: "nothing" }, undefined],
  ] as const)("%s", (_, canvas, answer) => {
    expect(canvasAnswer(canvas)).toEqual(answer);
  });
});

it.each([
  ["a scene that moves normally and stands still here", false, true, "not moving"],
  ["a scene that moves here", true, true, undefined],
  ["a scene that never moves", false, false, undefined],
])("the note for %s", (_, moves, movesNormally, note) => {
  expect(movementNote(moves, movesNormally)).toBe(note);
});

describe("a canvas that is empty just after the window changes size", () => {
  const emptied = {
    answer: "check",
    detail: "the canvas is empty just after the window changes size",
  };
  it.each<[string, Answer, object]>([
    ["is check when it draws again", { answer: "live" }, emptied],
    ["is check when it hasn't drawn again yet", { answer: "check", detail: "" }, emptied],
    ["is still when a still covers it", { answer: "still" }, { answer: "still" }],
  ])("%s", (_, answer, expected) => {
    expect(emptiedAnswer(answer)).toEqual(expected);
  });
});

describe("the answer for a slide whose canvas draws no picture", () => {
  /** A canvas that draws nothing, on a slide with artwork that is the same as in the normal run. */
  const artwork: SlideLook = {
    drawing: "nothing",
    covered: 0,
    unlikeNormal: 0,
    noise: 0,
    isFlat: false,
  };
  const single = { answer: "blank", detail: "the canvas draws a single colour" };
  const nothing = { answer: "blank", detail: "nothing is on the slide" };
  const check = { answer: "check", detail: "the canvas draws nothing; look at the sheet" };

  it.each<[string, Partial<SlideLook>, object]>([
    ["is blank when a single colour covers the slide", { drawing: "flat", covered: 0.9 }, single],
    [
      "is blank for a single colour even when something new is behind it",
      { drawing: "flat", covered: 0.9, unlikeNormal: 0.5 },
      single,
    ],
    ["is check when a single colour is behind the artwork", { drawing: "flat" }, check],
    [
      "is check when no more changes behind a single colour than changes by itself",
      { drawing: "flat", covered: 0.2, noise: 0.2 },
      check,
    ],
    ["is still when something new is on the slide", { unlikeNormal: 0.001 }, { answer: "still" }],
    [
      "is check when the slide is no more unlike the normal run than that is unlike itself",
      { unlikeNormal: 0.2, noise: 0.2 },
      check,
    ],
    [
      "is still when the slide changed more than its own film grain",
      { unlikeNormal: 0.3, noise: 0.2 },
      { answer: "still" },
    ],
    ["is blank when one flat colour is left", { isFlat: true }, nothing],
    [
      "is blank when one flat colour is left of a slide that had more on it",
      { isFlat: true, unlikeNormal: 0.5 },
      nothing,
    ],
    ["is check when only the usual artwork is left", {}, check],
  ])("%s", (_, look, answer) => {
    expect(slideAnswer({ ...artwork, ...look })).toEqual(answer);
  });
});

describe("the picture after pressing", () => {
  const live = { answer: "live" } as const;
  const check = { answer: "check", detail: "doesn't look as it does when opened at this click" };
  it.each<[string, Answer, number, object]>([
    ["ignores motion that has a match", live, 0, live],
    ["allows a tenth of a percentage point", live, 0.001, live],
    ["asks for a check beyond the margin", live, 0.0011, check],
    ["keeps a still", { answer: "still" }, 0.9, { answer: "still" }],
    [
      "keeps the reason for a blank",
      { answer: "blank", detail: crash },
      0.9,
      { answer: "blank", detail: crash },
    ],
  ])("%s", (_, answer, difference, expected) => {
    expect(pressedAnswer(answer, difference)).toEqual(expected);
  });
});

it("reports a smaller drawing buffer only when both sizes are known", () => {
  const normal = { width: 1280, height: 720, area: 1280 * 720 };
  const half = { width: 640, height: 360, area: normal.area };
  expect(drawingNote(half, normal)).toBe("drawing 640x360");
  expect(drawingNote(normal, normal)).toBeUndefined();
  expect(drawingNote(half, undefined)).toBeUndefined();
  expect(drawingNote(undefined, normal)).toBeUndefined();
});

it("reports a drawing stretched by a resize and allows rounding when it follows the window", () => {
  const normal = { width: 1280, height: 720, area: 1280 * 720 };
  const larger = { width: 1920, height: 1080, area: 1920 * 1080 };
  expect(drawingNote({ ...normal, area: larger.area }, normal)).toBe("drawing 1280x720");
  expect(drawingNote({ ...larger, width: 1919 }, normal)).toBeUndefined();
});
