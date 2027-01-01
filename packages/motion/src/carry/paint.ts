/** Sample the motion curves independently of the browser's playback clock. */
import type { Piece } from "@react-decks/runtime";
import { rise } from "../tokens";
import { figurePose, typeOffset } from "./timing";

/** Convert a canvas displacement to local units without applying the SVG origin. */
export function displacement(el: Element, scale: number) {
  const matrix =
    el instanceof SVGGraphicsElement && el.ownerSVGElement ? el.getScreenCTM()?.inverse() : null;
  // Inside a `Drift` a pixel of the element's own is bigger or smaller than one of the slide's.
  const layer = el.closest<HTMLElement>("[data-deck-drifting]");
  const zoom = layer ? layer.getBoundingClientRect().width / layer.offsetWidth / scale : 1;
  return (x: number, y: number) =>
    matrix
      ? new DOMPoint(x * scale, y * scale, 0, 0).matrixTransform(matrix)
      : { x: x / zoom, y: y / zoom };
}

function lineFraction({ el, box }: Piece) {
  const style = getComputedStyle(el);
  const normalLeading = 1.2;
  const line =
    Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * normalLeading;
  const multilineThreshold = 1.5;
  return box.height > line * multilineThreshold ? line / box.height : 1;
}

function mask(offset: number, fraction: number, sign: number, y: number) {
  if (fraction < 1 && y !== 0) {
    // Sweep the aperture across the remaining rows without moving them through each other.
    const closed = Math.min(1, Math.abs(offset)) * 100;
    const top = (sign < 0 ? closed : 0) - y;
    const bottom = (sign > 0 ? closed : 0) + y;
    return `inset(${top}% -100% ${bottom}% -100%)`;
  }
  const bleed = 15;
  return y === 0 ? "none" : `inset(${-bleed - y}% -100% ${y - bleed}% -100%)`;
}

/** The wipe and mask poses rest at an inset of zero or less, which cuts nothing. */
function cuts(clip: string) {
  const inset = clip.match(/^inset\(([-\d.a-z% ]+)\)$/);
  return clip !== "none" && !inset?.[1]?.split(" ").every((side) => Number.parseFloat(side) <= 0);
}

/**
 * Insets composited onto a resting clip add to it, so a clip that cuts nothing steps aside for
 * the change. Returns its restore.
 */
export function unclip(el: Piece["el"]) {
  if (cuts(getComputedStyle(el).clipPath)) return () => {};
  const inline = el.style.clipPath;
  el.style.clipPath = "none";
  return () => {
    el.style.clipPath = inline;
  };
}

/** Countertranslate the aperture. A line the author clips keeps that clip and fades instead. */
export function typePose(
  piece: Piece | HTMLElement,
  arriving: boolean,
  early: boolean,
  lag: number,
  sign: number,
) {
  const word = piece instanceof HTMLElement;
  const fraction = word ? 1 : lineFraction(piece);
  const clipped = !word && cuts(getComputedStyle(piece.el).clipPath);
  return (time: number) => {
    const offset = sign * typeOffset(time, arriving, early, lag);
    const y = rise.clear * fraction * offset;
    const translate = `0 ${y}%`;
    if (clipped) return { translate, filter: `opacity(${1 - Math.min(1, Math.abs(offset))})` };
    return { translate, clipPath: mask(offset, fraction, sign, y) };
  };
}

/** A motion path leaves transform and translate untouched when GSAP first reads the figure. */
export function figure(
  piece: Piece,
  arriving: boolean,
  alone: boolean,
  sign: number,
  scale: number,
) {
  const maxLift = 72;
  const lift = Math.min(maxLift, piece.box.height * 0.12);
  const local = displacement(piece.el, scale);
  return (time: number): Keyframe => {
    const { offset, alpha } = figurePose(time, arriving, alone);
    const { x, y } = local(0, sign * lift * offset);
    const filter = `opacity(${alpha})`;
    if (piece.el instanceof SVGElement && piece.el.ownerSVGElement)
      return { translate: `${x}px ${y}px`, filter };
    return {
      offsetPosition: "auto",
      offsetAnchor: "0px 0px",
      offsetPath: "ray(180deg)",
      offsetRotate: "0deg",
      offsetDistance: `${y}px`,
      filter,
    };
  };
}
