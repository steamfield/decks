/** What a slide's place in the deck means for the canvas: who has it, and when it draws. */
import "./held-clock.test-support";

import { defineTransition } from "@react-decks/runtime";
import { act, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { type LiveCanvas, type LiveScene, useLiveCanvas } from "../index";
import { setupMotion } from "../motion.test-support";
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

it("gives a neighbour neither the scene nor a still", async () => {
  const scene = recordedScene();
  await mountSlides([scene.canvas, scene.canvas]);
  await scene.open();
  await play(100);
  expect(shownOn(1)).toBe("live with the scene");
  expect(shownOn(2)).toBe("opening");
});

it("keeps a neighbour waiting while the still is up on the slide that has the canvas", async () => {
  const scene = recordedScene();
  await mountSlides([scene.canvas, scene.canvas]);
  await play(1300);
  expect(shownOn(1)).toBe("still");
  expect(shownOn(2)).toBe("opening");
});

it("moves the canvas to the next slide that uses it, with the scene running", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, scene.canvas]);
  await scene.open();
  await play(1000);
  await press("{ArrowDown}");
  expect(shownOn(1)).toBe("opening");
  expect(shownOn(2)).toBe("live with the scene");
  const [canvas] = scene.canvases;
  expect(canvas).toBeVisible();
  expect(screen.getByLabelText("Scene 2")).toContainElement(canvas ?? null);
  await play(1000);
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
  expect(scene.seconds.at(-1)).toBeGreaterThan(1.9);
});

it("stops drawing on a slide without the canvas, and goes on from there on the way back", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, null]);
  await scene.open();
  await play(1000);
  const drawn = [...scene.seconds];
  await press("{ArrowDown}");
  await play(5000);
  expect(scene.seconds).toEqual(drawn);
  expect(awaited()).toEqual([]);

  await press("{ArrowUp}");
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.canvases[0]).toBeVisible();
  await play(20);
  expect(scene.seconds.at(-1)).toBe(drawn.at(-1));
  await play(100);
  expect(scene.seconds.at(-1)).toBeGreaterThan(drawn.at(-1) ?? 0);
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it("keeps a scene that opens after its slide was left, and draws it on the way back", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, null]);
  await play(1000);
  await press("{ArrowDown}");
  expect(awaited()).toEqual([]);
  await play(5000);
  await scene.open();
  await play(1000);
  expect(scene.calls).toEqual(["open"]);
  expect(shownOn(1)).toBe("opening");

  await press("{ArrowUp}");
  expect(shownOn(1)).toBe("opening with the scene");
  await play(100);
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it("doesn't start again on the way back to a scene that was left before its first frame", async () => {
  const scene = recordedScene();
  scene.ready = false;
  const { press } = await mountSlides([scene.canvas, null]);
  await scene.open();
  await play(100);
  await press("{ArrowDown}");
  await press("{ArrowUp}");
  scene.ready = true;
  await play(100);
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it.each([
  ["the way back to a slide left in the dark", [true, false], 1000, "{ArrowDown}{ArrowUp}", 1],
  ["another slide after one with its still up", [true, true], 1300, "{ArrowDown}", 2],
] as const)(
  "waits the whole time again before the still comes up on %s",
  async (_name, uses, before, keys, arrived) => {
    const scene = recordedScene();
    const { press } = await mountSlides(uses.map((used) => (used ? scene.canvas : null)));
    await play(before);
    await press(keys);
    expect(shownOn(arrived)).toBe("opening");
    await play(1100);
    expect(shownOn(arrived)).toBe("opening");
    await play(200);
    expect(shownOn(arrived)).toBe("still");
  },
);

it("gives the arriving slide the canvas during a live transition, and the leaving one its still", async () => {
  const remove = defineTransition("slow", () => ({ durationMs: 800, seek() {}, dispose() {} }));
  onTestFinished(remove);
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, scene.canvas], { transition: "slow" });
  // The transition has no frames, so both slides are active for as long as the test looks.
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  await scene.open();
  await play(100);
  await press("{ArrowDown}");
  expect(shownOn(1)).toBe("still");
  expect(shownOn(2)).toBe("live with the scene");
  expect(screen.getByLabelText("Scene 2")).toContainElement(scene.canvases[0] ?? null);
});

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

it("hides the canvas while motion is instant, and takes over from the still after it", async () => {
  const scene = recordedScene();
  await mountSlides([scene.canvas]);
  await scene.open();
  await play(100);
  const drawn = scene.seconds.length;
  const setMotion = (mode: string) =>
    act(async () => document.documentElement.setAttribute("data-deck-motion", mode));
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

it("opens once when React mounts effects twice", async () => {
  const scene = recordedScene();
  await mountSlides([scene.canvas], { strict: true });
  await scene.open();
  await play(100);
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

it("keeps two canvases on different slides apart", async () => {
  const first = recordedScene({ name: "The first" });
  const second = recordedScene({ name: "The second" });
  const { press } = await mountSlides([first.canvas, second.canvas]);
  await first.open();
  await play(100);
  expect(second.calls).toEqual([]);
  await press("{ArrowDown}");
  expect(shownOn(2)).toBe("opening");
  expect(awaited()).toEqual(["The second"]);
  const drawn = first.seconds.length;
  await second.open();
  await play(100);
  expect(shownOn(2)).toBe("live with the scene");
  expect(first.seconds).toHaveLength(drawn);
  expect(second.calls).toEqual(["open", "start(false)", "resize 800x600 at 1", "draw"]);
});

/** A slide whose module is edited: the button gives the hook the new canvas, as a hot update does. */
function EditedSlide({ canvases }: { canvases: [LiveCanvas<LiveScene>, LiveCanvas<LiveScene>] }) {
  const [version, setVersion] = useState<0 | 1>(0);
  const { state, ref } = useLiveCanvas(canvases[version]);
  return (
    <>
      <p>{`Version ${version} is ${state}`}</p>
      <button type="button" onClick={() => setVersion(1)}>
        Edit
      </button>
      <div ref={ref} />
    </>
  );
}

it("lets go of a canvas that an edited module has replaced", async () => {
  const before = recordedScene();
  const after = recordedScene();
  const { user } = await setupMotion(() => (
    <EditedSlide canvases={[before.canvas, after.canvas]} />
  ));
  await before.open();
  await play(100);
  const drawn = before.seconds.length;
  await user.click(screen.getByRole("button", { name: "Edit" }));
  await after.open();
  await play(100);
  expect(screen.getByText("Version 1 is live")).toBeVisible();
  expect(before.seconds).toHaveLength(drawn);
  expect(before.canvases[0]).not.toBeVisible();
  expect(after.canvases[0]).toBeVisible();
});
