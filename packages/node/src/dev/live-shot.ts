/** One picture of a slide with its scene running, and whether the scene is what the picture shows. */
import type { Page } from "playwright-core";
import type { PixelReader } from "./pixels";
import { answered, findScene, sceneShot } from "./scene";
import { type SceneState, sceneState, waitForScene } from "./scene-state";

export interface LiveShot {
  readonly picture: Buffer;
  /** Undefined when there is no scene to answer for. */
  readonly answer: "live" | "still" | "blank" | undefined;
  /** What the canvas is doing, as the end of a sentence about the slide. */
  readonly reason: string;
}

/**
 * Waits for the scene and takes the picture. The page was opened with `watchScene`, in live motion.
 * @throws {DeckError} When the page stops answering.
 */
export async function liveShot(page: Page, pixels: PixelReader): Promise<LiveShot> {
  const state = await waitForScene(page, pixels);
  // Bracket the picture with two views of the background so moving edges don't count.
  const hidden =
    state.drawing === "picture" && !state.lost && !state.crash && !state.left
      ? await sceneShot(page, "rest", state.kind)
      : undefined;
  const picture = await answered(page.screenshot());
  if (hidden) {
    const again = await sceneShot(page, "rest", state.kind);
    if ((await findScene(page)).left)
      return { picture, ...(await answer(page, pixels, { ...state, left: true })) };
    const isSeen = await pixels.visible(picture, hidden, again, state.boxes);
    // A scene that has cleared its canvas for a moment looks covered too.
    if (!isSeen && (await sceneState(page, pixels, state.kind)).drawing === "picture")
      return { picture, answer: "blank", reason: "has something covering the whole canvas" };
  }
  return { picture, ...(await answer(page, pixels, state)) };
}

async function answer(
  page: Page,
  pixels: PixelReader,
  state: SceneState,
): Promise<Omit<LiveShot, "picture">> {
  if (state.crash) return { answer: "blank", reason: `threw an error: ${state.crash}` };
  // Naming the 3D kind hides none of the slide's other canvases: a chart is still something to see.
  if (state.left)
    return (await pixels.isFlat(await sceneShot(page, "bare", "webgl")))
      ? { answer: "blank", reason: "is blank because the canvas left the slide" }
      : { answer: "still", reason: "shows a still because the canvas left the slide" };
  if (state.lost) return { answer: "blank", reason: "shows a canvas whose WebGL context is lost" };
  if (state.drawing === "picture") return { answer: "live", reason: "is running" };
  if (state.drawing === "flat")
    return { answer: "blank", reason: "has a canvas that draws a single colour" };
  if (!state.kind && !state.asked)
    return { answer: undefined, reason: "has no canvas. Leave out --live to shoot it as it is" };
  const canvas = state.kind
    ? "has a canvas that draws nothing"
    : "asked for WebGL and has no canvas";
  if (await pixels.isFlat(await sceneShot(page, "bare", state.kind)))
    return { answer: "blank", reason: `${canvas}, and nothing is in its place` };
  return { answer: "still", reason: `${canvas}, so the picture shows only what is around it` };
}
