/**
 * Turns what was measured on a slide into an answer: live, still, blank or check. The canvas is
 * asked first, and only a canvas without a picture makes the slide around it matter.
 */
import type { Drawing } from "./pixels";
import type { Scene } from "./scene";
import type { SceneState } from "./scene-state";

export interface Answer {
  readonly answer: "live" | "still" | "blank" | "check";
  /** Why, for an answer that needs a reason. */
  readonly detail?: string;
}

/** The slide without its canvas, against the canvas and the normal run. Shares go from 0 to 1. */
export interface SlideLook {
  readonly drawing: Drawing;
  /** The share of the slide that changes when the canvas is hidden. */
  readonly covered: number;
  /** The share of the slide that is unlike the normal run, both without their canvas. */
  readonly unlikeNormal: number;
  /** The share of the normal run that changes by itself in a second, such as film grain or a clock. */
  readonly noise: number;
  /** The slide is one colour from edge to edge. */
  readonly isFlat: boolean;
}

const blank = (detail: string): Answer => ({ answer: "blank", detail });

/** The answer the canvas gives by itself, or undefined when it draws no picture. */
export function canvasAnswer({
  crash,
  lost,
  drawing,
}: Pick<SceneState, "crash" | "lost" | "drawing">): Answer | undefined {
  if (crash) return blank(crash);
  // Before the picture, because Chrome draws an icon where a lost canvas was.
  if (lost) return blank("the canvas is on the slide with a lost context");
  if (drawing === "picture") return { answer: "live" };
  return undefined;
}

/**
 * The answer for a scene whose canvas was empty in the first picture after a change of size. Nobody
 * would call it live, and a still that covers the change is as good as before.
 */
export function emptiedAnswer(answer: Answer): Answer {
  if (answer.answer !== "live" && answer.answer !== "check") return answer;
  return { answer: "check", detail: "the canvas is empty just after the window changes size" };
}

/** What to add to a live scene that stands still here, unless it does so in the normal run too. */
export function movementNote(moves: boolean, movesNormally: boolean): string | undefined {
  return movesNormally && !moves ? "not moving" : undefined;
}

/** The answer for a slide whose canvas draws no picture. */
export function slideAnswer({ drawing, covered, unlikeNormal, noise, isFlat }: SlideLook): Answer {
  // A single colour that hides nothing is behind something else, so nobody sees it.
  if (drawing === "flat" && covered > noise) return blank("the canvas draws a single colour");
  if (isFlat) return blank("nothing is on the slide");
  if (unlikeNormal > noise) return { answer: "still" };
  return { answer: "check", detail: "the canvas draws nothing; look at the sheet" };
}

// At 320 by 180 a thin line across part of the slide covers only a few dozen pixels.
const PRESS_MARGIN = 0.001;

/** A visible difference from opening the slide is worth checking, even if the canvas drew. */
export function pressedAnswer(answer: Answer, difference: number): Answer {
  if (answer.answer === "blank" || answer.answer === "still") return answer;
  if (difference <= PRESS_MARGIN) return answer;
  return { answer: "check", detail: "doesn't look as it does when opened at this click" };
}

/** Allow rounding and small changes in the number of drawing pixels per window pixel. */
export function drawingNote(buffer: Scene["buffer"], normal: Scene["buffer"]): string | undefined {
  if (
    !buffer ||
    !normal ||
    !buffer.area ||
    !normal.area ||
    (buffer.width * buffer.height) / buffer.area >=
      (0.9 * normal.width * normal.height) / normal.area
  )
    return undefined;
  return `drawing ${buffer.width}x${buffer.height}`;
}
