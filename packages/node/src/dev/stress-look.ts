/** Looks at a slide under one condition: takes its picture and measures what the answer needs. */
import { setTimeout as sleep } from "node:timers/promises";
import { answered, sceneShot } from "./scene";
import { sceneState } from "./scene-state";
import { type Answer, canvasAnswer, movementNote, slideAnswer } from "./stress-answer";
import type { OpenSlide } from "./stress-conditions";

/** The normal slide without its canvas at one window size, and how much of it changes by itself. */
export interface Reference {
  readonly rest: Buffer;
  readonly noise: number;
}

const NOISE_MS = 1000;

/** What a picture shows, and the picture. */
export interface Look extends Answer {
  /** Frames a second, for a live scene. */
  readonly fps?: number;
  /** Whether a live scene changed over about a second. */
  readonly moving?: boolean;
  readonly picture: Buffer;
}

/**
 * Takes the picture, then measures what answers for it.
 *
 * @param movesNormally - Whether the scene moves in the normal run.
 * @param normally - The normal slide at this window size, asked for only when the canvas is empty.
 */
export async function lookAt(
  slide: OpenSlide,
  movesNormally: boolean,
  normally: () => Promise<Reference>,
): Promise<Look> {
  const { page, pixels, kind } = slide;
  const picture = await answered(page.screenshot());
  const { drawing, lost, crash } = await sceneState(page, pixels, kind);
  const answer = canvasAnswer({ drawing, lost, crash });
  if (answer?.answer === "live") {
    const motion = await measureMotion(slide);
    const note = movementNote(motion.moving, movesNormally);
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
