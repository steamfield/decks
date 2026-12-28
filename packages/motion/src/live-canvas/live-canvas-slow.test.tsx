/** A scene that takes longer to load than its slide waits, and keys pressed before it has. */
import "./held-clock.test-support";

import { act } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import {
  awaited,
  fake,
  giveElementsSize,
  mountSlides,
  play,
  recordedScene,
  shownOn,
} from "./live-canvas.test-support";

beforeEach(() => {
  giveElementsSize(800, 600);
});

const setMotion = (mode: "live" | "instant") =>
  act(async () => document.documentElement.setAttribute("data-deck-motion", mode));

it("shows the next slide's still at once, and takes over from it", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, scene.canvas]);
  await play(1300);
  // Before the key too, so the picture has loaded by then.
  expect(shownOn(2)).toBe("still");
  await press("{ArrowDown}");
  expect(shownOn(2)).toBe("still");

  await scene.open();
  await play(100);
  expect(shownOn(2)).toBe("still with the scene");
  await play(1000);
  expect(shownOn(2)).toBe("live with the scene");
  expect(scene.calls).toEqual(["open", "start(true)", "resize 800x600 at 1", "draw"]);
});

it.each([
  ["the next slide", true, "{ArrowDown}", 2],
  ["the way back from a slide without the canvas", false, "{ArrowDown}{ArrowUp}", 1],
] as const)("doesn't wait the whole time again on %s", async (_name, shared, keys, arrived) => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, shared ? scene.canvas : null]);
  await play(1000);
  await press(keys);
  expect(shownOn(arrived)).toBe("opening");
  await play(100);
  expect(shownOn(arrived)).toBe("opening");
  await play(200);
  expect(shownOn(arrived)).toBe("still");
});

it("keeps the stills up on the next slide after motion was instant for a moment", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, scene.canvas]);
  await play(500);
  await setMotion("instant");
  await setMotion("live");
  await play(2000);
  await press("{ArrowDown}");
  expect(shownOn(2)).toBe("still");
});

it("starts fresh on a later slide when the scene has opened in between", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, null, scene.canvas]);
  await play(1300);
  await press("{ArrowDown}");
  await scene.open();
  await play(1000);
  await press("{ArrowDown}");
  await play(20);
  expect(shownOn(3)).toBe("live with the scene");
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it("goes on without a new start once it has drawn, however slow it was to load", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, null]);
  await play(1300);
  await scene.open();
  await play(1000);
  await setMotion("instant");
  await press("{ArrowDown}");
  await setMotion("live");
  await press("{ArrowUp}");
  expect(shownOn(1)).toBe("live with the scene");
  await play(100);
  expect(scene.calls).toEqual(["open", "start(true)", "resize 800x600 at 1", "draw"]);
});

it("lets a page that plays the deck in a frame go on once the still is up", async () => {
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  fake(window, "parent", () => ({}));
  await play(1100);
  expect(awaited()).toEqual(["The scene"]);
  await play(200);
  expect(shownOn(1)).toBe("still");
  expect(awaited()).toEqual([]);
});
