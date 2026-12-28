/** Slides outside live motion show their stills, and what the canvas does once they are back. */
import "./held-clock.test-support";

import { act, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import {
  awaited,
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

it.each([
  ["overview", "/#/overview/1"],
  ["presenter", "/#/presenter/1"],
  ["print", "/#/print"],
  ["play with instant motion", "/?motion=instant#/1"],
])("shows the still and opens nothing in %s", async (_name, url) => {
  const scene = recordedScene();
  await mountSlides([scene.canvas], { url });
  await play(2000);
  expect(shownOn(1)).toBe("still");
  expect(scene.calls).toEqual([]);
  expect(awaited()).toEqual([]);
});

it("stops drawing in the overview, and takes over from the still after it", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas]);
  await scene.open();
  await play(100);
  const drawn = scene.seconds.length;
  await press("o");
  expect(shownOn(1)).toBe("still");
  await play(2000);
  expect(scene.seconds).toHaveLength(drawn);
  await press("{Escape}");
  expect(shownOn(1)).toBe("still with the scene");
  await play(100);
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.calls).toEqual([
    "open",
    "start(false)",
    "resize 800x600 at 1",
    "draw",
    "start(true)",
    "draw",
  ]);
});

it("opens on a dark slide after an overview from a slide without the canvas", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, null], { url: "/#/2" });
  await press("o");
  await press("{Escape}");
  await play(2000);
  expect(shownOn(1)).toBe("opening");
  await press("{ArrowUp}");
  expect(shownOn(1)).toBe("opening");
  await scene.open();
  await play(100);
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it("is live at once after an overview from a slide without the canvas", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, null]);
  await scene.open();
  await play(100);
  await press("{ArrowDown}");
  await press("o");
  await press("{Escape}");
  await play(2000);
  await press("{ArrowUp}");
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.canvases[0]).toBeVisible();
  await play(100);
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it("forgets the still of a slide that was left while motion was instant", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, null]);
  await setMotion("instant");
  await press("{ArrowDown}");
  await setMotion("live");
  await press("{ArrowUp}");
  expect(shownOn(1)).toBe("opening");
  await scene.open();
  await play(100);
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it("goes on without a new start after its still was up on a slide that was then left", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, null]);
  await scene.open();
  await play(100);
  await setMotion("instant");
  await press("{ArrowDown}");
  await setMotion("live");
  await play(2000);
  await press("{ArrowUp}");
  expect(shownOn(1)).toBe("live with the scene");
  await play(100);
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it("takes over from the still on a slide picked in the overview", async () => {
  const scene = recordedScene();
  const { press, user } = await mountSlides([scene.canvas, null]);
  await scene.open();
  await play(100);
  await press("{ArrowDown}");
  await press("o");
  await user.click(screen.getByRole("button", { name: "Slide 1: Slide 1" }));
  expect(shownOn(1)).toBe("still with the scene");
  await play(1000);
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.calls.slice(-3)).toEqual(["draw", "start(true)", "draw"]);
});

it("hides the canvas while motion is instant, and takes over from the still after it", async () => {
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await scene.open();
  await play(100);
  const drawn = scene.seconds.length;
  await setMotion("instant");
  await play(500);
  expect(shownOn(1)).toBe("still");
  expect(scene.canvases[0]).not.toBeVisible();
  expect(scene.seconds).toHaveLength(drawn);
  await setMotion("live");
  await play(100);
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.canvases[0]).toBeVisible();
  expect(scene.calls.slice(-3)).toEqual(["draw", "start(true)", "draw"]);
});
