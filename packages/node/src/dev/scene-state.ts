/** What a slide's scene is showing now, and the wait for it to show something. */
import { setTimeout as sleep } from "node:timers/promises";
import { errors, type Page } from "playwright-core";
import type { Drawing, PixelReader } from "./pixels";
import { findScene, type Scene, type SceneKind, sceneShot } from "./scene";

export interface SceneState extends Scene {
  readonly drawing: Drawing;
}

/** How long a scene may take to draw, in milliseconds. */
export const PATIENCE = 10_000;
const BETWEEN_LOOKS = 100;

/** Looks at the scene once. `kind` is the kind an earlier look found, when there was one. */
export async function sceneState(
  page: Page,
  pixels: PixelReader,
  kind?: SceneKind,
): Promise<SceneState> {
  const scene = await findScene(page, kind);
  if (!scene.boxes.length) return { ...scene, drawing: "nothing" };
  const shot = await sceneShot(page, "scene", scene.kind);
  return { ...scene, drawing: await pixels.drawing(shot, scene.boxes) };
}

/**
 * Waits for the scene to draw a picture and for the deck to settle, `patience` milliseconds in
 * all, and says how things stand then. A scene that never draws and a slide that never settles
 * are answers, not errors.
 */
export async function waitForScene(
  page: Page,
  pixels: PixelReader,
  kind?: SceneKind,
  patience: number = PATIENCE,
): Promise<SceneState> {
  const end = performance.now() + patience;
  for (;;) {
    const state = await sceneState(page, pixels, kind);
    if (state.crash) return state;
    const left = end - performance.now();
    if (left <= 0) return state;
    if (state.drawing === "picture" && !state.lost) {
      await settle(page, left);
      // It may have given way to a still, or a 3D canvas may have joined a 2D one.
      return sceneState(page, pixels, kind);
    }
    await sleep(Math.min(BETWEEN_LOOKS, left));
  }
}

/** Waits for the deck to settle, for at most `ms`. A slide may be busy for as long as it is up. */
export async function settle(page: Page, ms: number): Promise<void> {
  try {
    await page.waitForFunction("window.__deck.settled().then(() => true)", undefined, {
      timeout: Math.max(1, ms),
    });
  } catch (cause) {
    if (!(cause instanceof errors.TimeoutError)) throw cause;
  }
}
