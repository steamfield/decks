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

/** The normal slide stays open through both presses so a moving scene can be watched once. */
export interface NormalPicture {
  readonly page: OpenSlide["page"];
  readonly pictures: Buffer[];
  readonly moving: boolean;
  readonly buffer: Scene["buffer"];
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
  const pressed = [look.picture];
  const compare = async () =>
    pressedAnswer(look, await slide.pixels.changedSlide(normal.pictures, pressed));
  let answer = await compare();
  if (answer.answer === "check" && (await changesByItself(slide.pixels, normal))) {
    // A single match rules out that pixel. Only a difference that survives needs a longer look.
    const watchNormal = normal.pictures.length === 2;
    for (let i = 0; i < DRIFT_LOOKS; i++) {
      await sleep(DRIFT_MS);
      if (watchNormal) normal.pictures.push(await answered(normal.page.screenshot()));
      pressed.push(await answered(slide.page.screenshot()));
    }
    answer = await compare();
  }
  return answer.answer === "live" ? look : { ...answer, picture: look.picture };
}

/** Whether the scene or anything beside it moves while nobody presses a key. */
async function changesByItself(pixels: OpenSlide["pixels"], { moving, pictures }: NormalPicture) {
  const [first, second] = pictures;
  return moving || (first && second && (await pixels.changed(first, second)) > 0);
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
    const note = [drawingNote(buffer, normal.buffer), movementNote(motion.moving, normal.moving)]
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
