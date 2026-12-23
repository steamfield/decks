/** The default change runs on the same public clock as a deck-defined transition. */
import { defineTransition, type Scene, type SlideChange, type Track } from "@react-decks/runtime";
import { duration } from "../tokens";
import { figure, lineFraction, mask, shared } from "./paint";
import { delay, end, release, typeOffset } from "./timing";
import { splitHeading } from "./words";

function singleFigure({ pieces }: Scene) {
  return pieces.length === 1 && pieces[0]?.role === "figure";
}

function scene(
  change: SlideChange,
  { pieces }: Scene,
  arriving: boolean,
  sign: number,
  cleanups: (() => void)[],
) {
  const lines = pieces.filter((p) => p.role === "item" || p.role === "text");
  const headings = change.to.pieces.filter((p) => p.role === "heading");
  const noHeading = !pieces.some((p) => p.role === "heading");
  let line = 0;
  return pieces.map((piece) => {
    if (piece.role === "figure")
      return figure(
        change,
        piece,
        arriving,
        singleFigure(change.from) && singleFigure(change.to),
        sign,
      );
    const heading = piece.role === "heading";
    const words = heading && splitHeading(piece.el);
    if (words) {
      cleanups.push(words.dispose);
      return (time: number) =>
        words.elements.forEach((el, i, list) => {
          mask(el, sign * typeOffset(time, arriving, true, delay(i, list.length, true)));
        });
    }
    change.restore(piece.el, ["translate", "clip-path"]);
    // Clear rows under a wrapping headline before its lower words reach them.
    const covered =
      !arriving &&
      headings.some(
        ({ box }) => box.y + box.height > piece.box.y && box.y < piece.box.y + piece.box.height,
      );
    const lag = heading ? 0 : delay(line++, lines.length, false);
    const fraction = lineFraction(piece);
    const early = covered || noHeading;
    return (time: number) =>
      mask(piece.el, sign * typeOffset(time, arriving, heading || early, lag), fraction, sign);
  });
}

/** Build a reversible track with no independently running animations. */
export function carry(change: SlideChange): Track {
  const back = change.direction === "backward";
  const sign = back ? -1 : 1;
  const durationMs = Math.min(change.budgetMs, (back ? duration.base : end) * 1000);
  const cleanups: (() => void)[] = [];
  const frames = [
    ...scene(change, change.from, false, sign, cleanups),
    ...scene(change, change.to, true, sign, cleanups),
    ...Array.from(change.shared.values(), (pair) => shared(change, pair.from, pair.to)),
  ];
  return {
    durationMs,
    entranceAtMs: back ? 0 : release * 1000,
    seek(ms) {
      const time = (ms / durationMs) * end;
      for (const frame of frames) frame(time);
    },
    dispose() {
      for (const cleanup of cleanups) cleanup();
    },
  };
}

defineTransition("carry", carry);
