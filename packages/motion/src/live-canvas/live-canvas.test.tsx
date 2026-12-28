/** One slide with a canvas: opening it, its still, its size and its frames. */
import "./held-clock.test-support";

import { expect, it } from "vitest";
import { createLiveCanvas } from "../index";
import {
  awaited,
  fake,
  giveElementsSize,
  giveWindowSize,
  mountSlides,
  play,
  recordedScene,
  setWindowHidden,
  shownOn,
} from "./live-canvas.test-support";

it("opens on a canvas in the page, and shows it once the first frame is drawn", async () => {
  giveElementsSize(800, 600);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  const [canvas] = scene.canvases;
  expect(scene.calls).toEqual(["open"]);
  expect(shownOn(1)).toBe("opening");
  expect(canvas).toBeInTheDocument();
  expect(canvas).not.toBeVisible();
  expect(canvas).toHaveStyle({ display: "block", width: "100%", height: "100%" });

  await scene.open();
  expect(shownOn(1)).toBe("opening with the scene");
  expect(canvas).not.toBeVisible();

  await play(100);
  expect(shownOn(1)).toBe("live with the scene");
  expect(canvas).toBeVisible();
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it("opens once and never brings the still up when the scene draws in time", async () => {
  giveElementsSize(800, 600);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await play(1100);
  await scene.open();
  await play(3000);
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it("opens a scene that comes without a promise", async () => {
  giveElementsSize(800, 600);
  const { scene, calls } = recordedScene();
  const { canvas } = recordedScene({ open: () => scene });
  await mountSlides([canvas]);
  await play(40);
  expect(shownOn(1)).toBe("live with the scene");
  expect(calls).toEqual(["start(false)", "resize 800x600 at 1", "draw"]);
});

it("brings the still up when the scene hasn't opened in 1.2 seconds", async () => {
  giveElementsSize(800, 600);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await play(1100);
  expect(shownOn(1)).toBe("opening");
  await play(200);
  expect(shownOn(1)).toBe("still");
  expect(scene.canvases[0]).not.toBeVisible();
});

it("waits as long as the deck asks before the still comes up", async () => {
  giveElementsSize(800, 600);
  const scene = recordedScene({ stillAfter: 3 });
  await mountSlides([scene.canvas]);
  await play(2900);
  expect(shownOn(1)).toBe("opening");
  await play(200);
  expect(shownOn(1)).toBe("still");
});

it("brings the still up for a scene that opened at once and has nothing to draw", async () => {
  giveElementsSize(800, 600);
  const scene = recordedScene();
  scene.ready = false;
  await mountSlides([scene.canvas]);
  await scene.open();
  await play(1100);
  expect(shownOn(1)).toBe("opening with the scene");
  expect(scene.canvases[0]).not.toBeVisible();
  await play(200);
  expect(shownOn(1)).toBe("still with the scene");

  scene.ready = true;
  await play(1000);
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.canvases[0]).toBeVisible();
  expect(scene.calls).toEqual([
    "open",
    "start(false)",
    "resize 800x600 at 1",
    "draw",
    "start(true)",
    "draw",
  ]);
});

it("takes over from the still only once it has faded in", async () => {
  giveElementsSize(800, 600);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await play(1240);
  expect(shownOn(1)).toBe("still");
  await scene.open();
  await play(500);
  expect(scene.calls).toEqual(["open"]);
  expect(shownOn(1)).toBe("still with the scene");
  await play(200);
  expect(scene.calls).toEqual(["open", "start(true)", "resize 800x600 at 1", "draw"]);
  expect(shownOn(1)).toBe("live with the scene");
});

it("doesn't count the time the window is hidden towards the still", async () => {
  giveElementsSize(800, 600);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await play(1000);
  await setWindowHidden(true);
  await setWindowHidden(false);
  // A hidden window has no frames, so all of its time arrives with the first one after it.
  await play(60_000, 60_000);
  await play(100);
  expect(shownOn(1)).toBe("opening");
  await play(200);
  expect(shownOn(1)).toBe("still");
});

it("holds settled() until the scene is live, also while the still is up", async () => {
  giveElementsSize(800, 600);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  expect(awaited()).toEqual(["The scene"]);
  await play(1300);
  expect(shownOn(1)).toBe("still");
  expect(awaited()).toEqual(["The scene"]);
  await scene.open();
  expect(awaited()).toEqual(["The scene"]);
  await play(1000);
  expect(awaited()).toEqual([]);
});

it("tells the scene how long it has been on screen", async () => {
  giveElementsSize(800, 600);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await play(500);
  await scene.open();
  await play(1000);
  await setWindowHidden(true);
  await setWindowHidden(false);
  await play(9000, 9000);
  await play(1000);
  expect(scene.seconds[0]).toBe(0);
  expect(scene.seconds).toEqual(scene.seconds.toSorted((a, b) => a - b));
  // Two seconds on screen, less the frame it started with.
  expect(scene.seconds.at(-1)).toBeCloseTo(1.98, 5);
});

it("tells the scene how much time is new, and doesn't let it leap after a stall", async () => {
  giveElementsSize(800, 600);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await scene.open();
  await play(40);
  await play(700, 700);
  await play(20);
  expect(scene.steps).toEqual([0, 0.02, 0.1, 0.02]);
  expect(scene.seconds.at(-1)).toBeCloseTo(0.14, 5);
});

it("tells the scene its size before a draw, and only when it has changed", async () => {
  const size = giveElementsSize(800, 600);
  let sharpness = 2;
  fake(window, "devicePixelRatio", () => sharpness);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await scene.open();
  await play(500);
  size.width = 1000;
  await play(500);
  sharpness = 1;
  await play(500);
  expect(scene.calls).toEqual([
    "open",
    "start(false)",
    "resize 800x600 at 2",
    "draw",
    "resize 1000x600 at 2",
    "draw",
    "resize 1000x600 at 1",
    "draw",
  ]);
});

it("counts the scale of the slide in the pixels it draws", async () => {
  giveElementsSize(800, 600);
  const resizeWindow = giveWindowSize(960, 540);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await scene.open();
  await play(100);
  await resizeWindow(1440, 810);
  await play(100);
  expect(scene.calls).toEqual([
    "open",
    "start(false)",
    "resize 800x600 at 0.5",
    "draw",
    "resize 800x600 at 0.75",
    "draw",
  ]);
});

it.each([
  ["wide", 5120, 2880],
  ["tall", 2880, 5120],
])("draws no more than 2560 x 1440 pixels on a large %s canvas", async (_name, width, height) => {
  giveElementsSize(width, height);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await scene.open();
  await play(100);
  expect(scene.calls).toContain(`resize ${width}x${height} at 0.5`);
});

it("draws nothing on an element without a size, and starts when it gets one", async () => {
  const size = giveElementsSize(800, 0);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await scene.open();
  await play(400);
  expect(scene.calls).toEqual(["open"]);
  expect(shownOn(1)).toBe("opening with the scene");
  size.height = 600;
  await play(100);
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it("draws fewer pixels when frames are slow, and undoes that when it doesn't help", async () => {
  giveElementsSize(2560, 1440);
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await scene.open();
  await play(12_000, 40);
  expect(scene.calls).toEqual([
    "open",
    "start(false)",
    "resize 2560x1440 at 1",
    "draw",
    "resize 2560x1440 at 0.75",
    "draw",
    "resize 2560x1440 at 1",
    "draw",
  ]);
  expect(shownOn(1)).toBe("live with the scene");
});

it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])("refuses a stillAfter of %s", (stillAfter) => {
  const { scene } = recordedScene();
  expect(() => createLiveCanvas({ name: "The room", stillAfter, open: () => scene })).toThrow(
    `stillAfter of "The room" is ${stillAfter}: use 0 or more seconds.`,
  );
});

it("brings the still up at once with a stillAfter of 0", async () => {
  giveElementsSize(800, 600);
  const scene = recordedScene({ stillAfter: 0 });
  await mountSlides([scene.canvas]);
  await play(20);
  expect(shownOn(1)).toBe("still");
});
