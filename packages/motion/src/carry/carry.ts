/** The default change runs on the same public clock as a deck-defined transition. */
import { defineTransition, type Scene, type SlideChange, type Track } from "@react-decks/runtime";
import { duration } from "../tokens";
import { figure, typePose, unclip } from "./paint";
import { shapes } from "./shapes";
import { shared } from "./shared";
import { delay, end, flight, release } from "./timing";
import { splitHeading } from "./words";

/** Two slides that are each one figure, such as full-panel charts, carry their own headlines. */
function figuresAlone({ from, to }: SlideChange) {
  return [from, to].every(({ pieces }) => pieces.length === 1 && pieces[0]?.role === "figure");
}

function scene(
  change: SlideChange,
  { pieces }: Scene,
  arriving: boolean,
  sign: number,
  scale: number,
  cleanups: (() => void)[],
  animate: (el: Element, pose: (time: number) => Keyframe) => void,
) {
  const lines = pieces.filter((p) => p.role === "item" || p.role === "text");
  const headings = change.to.pieces.filter((p) => p.role === "heading");
  const noHeading = !pieces.some((p) => p.role === "heading");
  const alone = figuresAlone(change);
  let line = 0;
  for (const piece of pieces) {
    if (piece.role === "figure") {
      animate(piece.el, figure(piece, arriving, alone, sign, scale));
      continue;
    }
    const heading = piece.role === "heading";
    const words = heading && splitHeading(piece.el);
    if (words) {
      cleanups.push(words.dispose);
      words.elements.forEach((el, i, list) => {
        animate(el, typePose(el, arriving, true, delay(i, list.length, true), sign));
      });
      continue;
    }
    // Clear rows under a wrapping headline before its lower words reach them.
    const covered =
      !arriving &&
      headings.some(
        ({ box }) => box.y + box.height > piece.box.y && box.y < piece.box.y + piece.box.height,
      );
    const lag = heading ? 0 : delay(line++, lines.length, false);
    cleanups.push(unclip(piece.el));
    animate(piece.el, typePose(piece, arriving, heading || covered || noHeading, lag, sign));
  }
}

const filmRate = 60;
const samples = Math.ceil(end * filmRate);

/** The curve of a shared object, for keyframes the browser interpolates itself. */
function flightEasing() {
  const points = Array.from({ length: samples + 1 }, (_, i) => flight((end * i) / samples));
  return `linear(${points.map((point) => point.toFixed(4)).join(",")})`;
}

/**
 * Build a reversible track with no independently running animations.
 * @throws Rethrows preparation errors after undoing partial work.
 */
export function carry(change: SlideChange): Track {
  const back = change.direction === "backward";
  const sign = back ? -1 : 1;
  const durationMs = Math.min(change.budgetMs, (back ? duration.base : end) * 1000);
  const cleanups: (() => void)[] = [];
  const animations: Animation[] = [];
  const frame = change.from.root.parentElement ?? change.from.root;
  const scale = frame.getBoundingClientRect().width / frame.offsetWidth;
  function animate(
    el: Element,
    pose: (time: number) => Keyframe,
    composite: CompositeOperation = "add",
  ) {
    const frames = Array.from({ length: samples + 1 }, (_, i) => pose((end * i) / samples));
    hold(el.animate(frames, { duration: durationMs, fill: "both", composite }));
  }
  function hold(animation: Animation) {
    animations.push(animation);
    animation.pause();
    animation.currentTime = 0;
  }
  function dispose() {
    for (const animation of animations) animation.cancel();
    for (const cleanup of cleanups) cleanup();
  }
  try {
    scene(change, change.from, false, sign, scale, cleanups, animate);
    scene(change, change.to, true, sign, scale, cleanups, animate);
    shared(change, scale, animate);
    const easing = flightEasing();
    shapes(change, (el, keyframes, composite) =>
      hold(el.animate(keyframes, { duration: durationMs, fill: "both", easing, composite })),
    );
  } catch (error) {
    dispose();
    throw error;
  }
  return {
    durationMs,
    // With no line of type to lead, the new figure's own headline starts as the old one goes.
    entranceAtMs: back ? 0 : (figuresAlone(change) ? duration.quick : release) * 1000,
    seek(ms) {
      for (const animation of animations) animation.currentTime = ms;
    },
    dispose,
  };
}

defineTransition("carry", carry);
