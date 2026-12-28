/** Every way a scene can fail ends in one warning and the stills. */
import "./held-clock.test-support";

import { expect, it } from "vitest";
import {
  awaited,
  giveElementsSize,
  mountSlides,
  play,
  recordedScene,
  recordWarnings,
  shownOn,
} from "./live-canvas.test-support";

const WARNING = "The scene is not available, so slides show stills.";
const broken = new Error("broken");
const breaks = () => {
  throw broken;
};

/** Checks that the stills are all there is, now and on the next slide that uses the canvas. */
async function expectStills(
  scene: ReturnType<typeof recordedScene>,
  { press }: Awaited<ReturnType<typeof mountSlides>>,
) {
  expect(shownOn(1)).toBe("still");
  expect(shownOn(2)).toBe("still");
  expect(awaited()).toEqual([]);
  for (const canvas of scene.canvases) expect(canvas).not.toBeInTheDocument();
  const calls = [...scene.calls];
  await press("{ArrowDown}");
  await play(2000);
  expect(shownOn(2)).toBe("still");
  expect(scene.calls).toEqual(calls);
  expect(awaited()).toEqual([]);
}

it.each([
  ["throws", breaks],
  ["rejects", () => Promise.reject(broken)],
])("shows stills when open %s", async (_how, open) => {
  giveElementsSize(800, 600);
  const warnings = recordWarnings();
  const scene = recordedScene({ open });
  const deck = await mountSlides([scene.canvas, scene.canvas]);
  await play(100);
  await expectStills(scene, deck);
  expect(warnings).toEqual([[WARNING, broken]]);
});

it("shows stills when open fails after the still has come up", async () => {
  giveElementsSize(800, 600);
  const warnings = recordWarnings();
  const scene = recordedScene();
  const deck = await mountSlides([scene.canvas, scene.canvas]);
  await play(1300);
  await scene.refuse(broken);
  await expectStills(scene, deck);
  expect(warnings).toEqual([[WARNING, broken]]);
});

it.each(["start", "resize", "draw"] as const)("shows stills when %s throws", async (method) => {
  giveElementsSize(800, 600);
  const warnings = recordWarnings();
  const scene = recordedScene();
  scene.scene[method] = breaks;
  const deck = await mountSlides([scene.canvas, scene.canvas]);
  await scene.open();
  await play(100);
  await expectStills(scene, deck);
  expect(warnings).toEqual([[WARNING, broken]]);
});

it("shows stills when the graphics context of a live scene is lost", async () => {
  giveElementsSize(800, 600);
  const warnings = recordWarnings();
  const scene = recordedScene();
  const deck = await mountSlides([scene.canvas, scene.canvas]);
  await scene.open();
  await play(100);
  await scene.loseContext();
  await expectStills(scene, deck);
  expect(warnings).toEqual([[WARNING, new Error("The graphics context was lost.")]]);
});

it("stays with the stills when the context is lost before open resolves", async () => {
  giveElementsSize(800, 600);
  const warnings = recordWarnings();
  const scene = recordedScene();
  const deck = await mountSlides([scene.canvas, scene.canvas]);
  await scene.loseContext();
  await scene.open();
  await play(100);
  await expectStills(scene, deck);
  expect(warnings).toHaveLength(1);
});

it("warns once about a context lost while no slide has the canvas, and shows stills on return", async () => {
  giveElementsSize(800, 600);
  const warnings = recordWarnings();
  const scene = recordedScene();
  const deck = await mountSlides([scene.canvas, null]);
  await scene.open();
  await play(100);
  await deck.press("{ArrowDown}");
  await scene.loseContext();
  await deck.press("{ArrowUp}");
  await play(2000);
  expect(shownOn(1)).toBe("still");
  expect(awaited()).toEqual([]);
  expect(warnings).toEqual([[WARNING, new Error("The graphics context was lost.")]]);
});

it("shows stills when frames are too slow to watch", async () => {
  giveElementsSize(1280, 720);
  const warnings = recordWarnings();
  const scene = recordedScene();
  const deck = await mountSlides([scene.canvas, scene.canvas]);
  await scene.open();
  await play(20_000, 200);
  await expectStills(scene, deck);
  expect(warnings).toEqual([[WARNING, new Error("A frame takes 200 ms here, too slow to watch.")]]);
});
