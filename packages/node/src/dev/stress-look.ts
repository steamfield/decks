/** Looks at a slide under one condition: takes its picture and measures what the answer needs. */
import { setTimeout as sleep } from "node:timers/promises";
import { answered, type Scene, sceneShot } from "./scene";
import { sceneState } from "./scene-state";
import {
  type Answer,
  canvasAnswer,
  drawingNote,
  emptiedAnswer,
  movementNote,
  pressedAnswer,
  slideAnswer,
} from "./stress-answer";
import type { Due, OpenSlide } from "./stress-conditions";

/** The normal slide without its canvas at one window size, and how much of it changes by itself. */
export interface Reference {
  readonly rest: Buffer;
  readonly noise: number;
}

const NOISE_MS = 1000;
/** How long a moving scene is watched, and how often, before it is called different. */
const DRIFT_LOOKS = 6;
const DRIFT_MS = 2000;

/** What a picture shows, and the picture. */
export interface Look extends Answer {
  /** Frames a second, for a live scene. */
  readonly fps?: number;
  /** Whether a live scene changed over about a second. */
  readonly moving?: boolean;
  readonly picture: Buffer;
}

/** The whole slide at rest and how much of it changes during the frame count. */
export interface NormalPicture {
  readonly picture: Buffer;
  readonly noise: number;
  readonly moving: boolean;
  readonly buffer: Scene["buffer"];
  readonly viewport: { width: number; height: number };
}

/**
 * Measures a picture and checks for a difference specific to this condition.
 * @param normally - The normal slide at this window size, asked for only when the canvas is empty.
 * @throws {DeckError} When the page stops answering.
 */
export async function lookAt(
  slide: OpenSlide,
  due: Extract<Due, string>,
  normal: NormalPicture,
  normally: () => Promise<Reference>,
): Promise<Look> {
  const look = await measure(slide, normal, normally);
  if (due === "emptied") return { ...look, ...emptiedAnswer(look) };
  if (due !== "pressed") return look;
  const difference = await slide.pixels.changedSlide(normal.picture, look.picture);
  let answer = pressedAnswer(look, difference, normal.noise);
  if (answer.answer === "check" && normal.moving)
    answer = pressedAnswer(look, difference, await drift(slide, look.picture));
  return answer.answer === "live" ? look : { ...answer, picture: look.picture };
}

/** The most of a slide that changes by itself in the time it takes to reach it with keys. */
async function drift({ page, pixels }: OpenSlide, from: Buffer): Promise<number> {
  let most = 0;
  for (let look = 0; look < DRIFT_LOOKS; look++) {
    await sleep(DRIFT_MS);
    most = Math.max(most, await pixels.changedSlide(from, await answered(page.screenshot())));
  }
  return most;
}

async function measure(
  slide: OpenSlide,
  normal: NormalPicture,
  normally: () => Promise<Reference>,
): Promise<Look> {
  const { page, pixels, kind } = slide;
  const picture = await answered(page.screenshot());
  const { drawing, lost, crash, buffer } = await sceneState(page, pixels, kind);
  const answer = canvasAnswer({ drawing, lost, crash });
  if (answer?.answer === "live") {
    const motion = await measureMotion(slide);
    const size = page.viewportSize();
    const sameSize =
      size?.width === normal.viewport.width && size.height === normal.viewport.height;
    const note = [
      sameSize && drawingNote(buffer, normal.buffer),
      movementNote(motion.moving, normal.moving),
    ]
      .filter(Boolean)
      .join(", ");
    return { ...answer, ...motion, ...(note && { detail: note }), picture };
  }
  if (answer) return { ...answer, picture };

  const rest = await sceneShot(page, "rest", kind);
  const { rest: normalRest, noise } = await normally();
  const look = {
    drawing,
    covered: await pixels.changed(picture, rest),
    unlikeNormal: await pixels.changed(normalRest, rest),
    noise,
    isFlat: await pixels.isFlat(await sceneShot(page, "bare", kind)),
  };
  return { ...slideAnswer(look), picture };
}

/** Counts frames for about a second, and for up to five when they are slow to come. */
const FRAME_RATE = `new Promise((done) => {
  let first;
  let frames = -1;
  setTimeout(() => done(Math.max(0, frames) / 5), 5000);
  requestAnimationFrame(function count(now) {
    first ??= now;
    frames++;
    if (frames >= 2 && now - first >= 1000) done((frames * 1000) / (now - first));
    else requestAnimationFrame(count);
  });
})`;

/**
 * The frame rate, and whether the scene changes. The frames are counted between the two pictures,
 * so that a scene at two frames a second has drawn again before it is said to stand still.
 */
export async function measureMotion({ page, pixels, kind }: OpenSlide) {
  const before = await sceneShot(page, "scene", kind);
  const fps = await answered(page.evaluate<number>(FRAME_RATE));
  const after = await sceneShot(page, "scene", kind);
  return { fps, moving: (await pixels.changed(before, after)) > 0 };
}

/** Looks at the normal slide without its canvas, twice, to see how much of it changes by itself. */
export async function takeReference({ page, pixels, kind }: OpenSlide): Promise<Reference> {
  const rest = await sceneShot(page, "rest", kind);
  await sleep(NOISE_MS);
  return { rest, noise: await pixels.changed(rest, await sceneShot(page, "rest", kind)) };
}
