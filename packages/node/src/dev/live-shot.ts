/** One picture of a slide with its scene running, and whether the scene is what the picture shows. */
import type { Page } from "playwright-core";
import { DeckError } from "./errors";
import type { PixelReader } from "./pixels";
import { sceneShot } from "./scene";
import { type SceneState, waitForScene } from "./scene-state";

export interface LiveShot {
  readonly picture: Buffer;
  readonly answer: "live" | "still" | "blank";
  /** What the canvas is doing, as the end of a sentence about the slide. */
  readonly reason: string;
}

/**
 * Waits for the scene and takes the picture. The page was opened with `watchScene`, in live motion.
 * @throws {DeckError} When no canvas is on the slide and nothing on the page asked for one.
 */
export async function liveShot(page: Page, pixels: PixelReader, slide: number): Promise<LiveShot> {
  const state = await waitForScene(page, pixels);
  if (!state.kind && !state.asked && !state.crash)
    throw new DeckError(
      `Slide ${slide} has no canvas, so there is no scene to wait for. Leave out --live.`,
    );
  return { picture: await page.screenshot(), ...(await answer(page, pixels, state)) };
}

async function answer(
  page: Page,
  pixels: PixelReader,
  state: SceneState,
): Promise<Omit<LiveShot, "picture">> {
  if (state.crash) return { answer: "blank", reason: `threw an error: ${state.crash}` };
  if (state.lost) return { answer: "blank", reason: "shows a canvas whose WebGL context is lost" };
  if (state.drawing === "picture") return { answer: "live", reason: "is running" };
  if (state.drawing === "flat")
    return { answer: "blank", reason: "has a canvas that draws a single colour" };
  if (await pixels.isFlat(await sceneShot(page, "rest", state.kind)))
    return { answer: "blank", reason: "has a canvas that draws nothing, and nothing in its place" };
  return {
    answer: "still",
    reason: "has a canvas that draws nothing, so the picture shows only what is around it",
  };
}
