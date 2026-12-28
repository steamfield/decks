/** What a slide's place in the deck means for the canvas: who has it, and when it draws. */
import "./held-clock.test-support";

import { defineTransition } from "@react-decks/runtime";
import { screen } from "@testing-library/react";
import { useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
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

it("shows the next slide's still at once while a slow scene is loading", async () => {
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

it("takes over from the still on the way back to a slow scene that opened meanwhile", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, null]);
  await play(1300);
  await press("{ArrowDown}");
  await scene.open();
  await play(1000);
  await press("{ArrowUp}");
  expect(shownOn(1)).toBe("still with the scene");
  await play(1000);
  expect(shownOn(1)).toBe("live with the scene");
  expect(scene.calls).toEqual(["open", "start(true)", "resize 800x600 at 1", "draw"]);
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

it("waits the whole time again on the way back to a slide left in the dark", async () => {
  const scene = recordedScene();
  const { press } = await mountSlides([scene.canvas, null]);
  await play(1000);
  await press("{ArrowDown}{ArrowUp}");
  expect(shownOn(1)).toBe("opening");
  await play(1100);
  expect(shownOn(1)).toBe("opening");
  await play(200);
  expect(shownOn(1)).toBe("still");
});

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

/** A slide that calls the hook twice. The button takes the second caller away, as a click can. */
function CaptionedSlide({ canvas }: { canvas: LiveCanvas<LiveScene> }) {
  const [captioned, setCaptioned] = useState(true);
  const { state, ref } = useLiveCanvas(canvas);
  return (
    <>
      <p>{`The scene is ${state}`}</p>
      {captioned && <Caption canvas={canvas} />}
      <button type="button" onClick={() => setCaptioned(false)}>
        Drop the caption
      </button>
      <div ref={ref} />
    </>
  );
}

function Caption({ canvas }: { canvas: LiveCanvas<LiveScene> }) {
  return <p>{`The caption is ${useLiveCanvas(canvas).state}`}</p>;
}

it("keeps the still up when one of the slide's two callers goes", async () => {
  const scene = recordedScene();
  const { user } = await setupMotion(() => <CaptionedSlide canvas={scene.canvas} />);
  await play(1300);
  expect(screen.getByText("The caption is still")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Drop the caption" }));
  expect(screen.getByText("The scene is still")).toBeVisible();
});

function ForeignSlide() {
  // @ts-expect-error -- only createLiveCanvas makes a LiveCanvas
  return <p>{useLiveCanvas({ name: "The room" }).state}</p>;
}

it("refuses a canvas that createLiveCanvas didn't make", () => {
  expect(() => renderToStaticMarkup(<ForeignSlide />)).toThrow(
    '"The room" is not a live canvas: make it with createLiveCanvas().',
  );
});
