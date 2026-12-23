/** Inline poses owned by the live track. */
import type { Piece, SlideChange } from "@react-decks/runtime";
import { rise } from "../tokens";
import { figurePose, flight } from "./timing";

/** A nested list or wrapped block should travel only as far as its first row. */
export function lineFraction({ el, box }: Piece) {
  const style = getComputedStyle(el);
  const normalLeading = 1.2;
  const line =
    Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * normalLeading;
  const multilineThreshold = 1.5;
  return box.height > line * multilineThreshold ? line / box.height : 1;
}

/** Countertranslate the clip so the aperture stays fixed on the page. */
export function mask(el: Piece["el"], offset: number, fraction = 1, sign = 1) {
  const y = rise.clear * fraction * offset;
  el.style.translate = `0 ${y}%`;
  if (fraction < 1 && y !== 0) {
    // Sweep the aperture across the remaining rows without moving them through each other.
    const closed = Math.min(1, Math.abs(offset)) * 100;
    const top = (sign < 0 ? closed : 0) - y;
    const bottom = (sign > 0 ? closed : 0) + y;
    el.style.clipPath = `inset(${top}% -100% ${bottom}% -100%)`;
    return;
  }
  const bleed = 15;
  el.style.clipPath = y === 0 ? "none" : `inset(${-bleed - y}% -100% ${y - bleed}% -100%)`;
}

/** Preserve authored transparency and leave transforms available to the figure's own animation. */
export function figure(
  change: SlideChange,
  piece: Piece,
  arriving: boolean,
  alone: boolean,
  sign: number,
) {
  const { el, box } = piece;
  const lift = Math.min(72, box.height * 0.12);
  const opacity = Number(getComputedStyle(el).opacity || 1);
  change.restore(el, ["translate", "opacity"]);
  return (time: number) => {
    const { offset, alpha } = figurePose(time, arriving, alone);
    el.style.translate = `0 ${sign * lift * offset}px`;
    el.style.opacity = String(opacity * alpha);
  };
}

/** Travel with one copy, lifting perpendicular to the route. */
export function shared(change: SlideChange, from: Piece, to: Piece) {
  const { el, box } = from;
  const dx = to.box.x - box.x;
  const dy = to.box.y - box.y;
  const bend = 0.08 * (dx < 0 ? -1 : 1);
  change.restore(to.el, ["opacity"]);
  change.restore(el, ["translate", "scale", "transform-origin", "transform-box"]);
  to.el.style.opacity = "0";
  el.style.transformBox = "fill-box";
  el.style.transformOrigin = "0 0";
  return (time: number) => {
    const p = flight(time);
    const arc = bend * Math.sin(Math.PI * p);
    el.style.translate = `${dx * p + dy * arc}px ${dy * p - dx * arc}px`;
    el.style.scale = `${1 + p * (to.box.width / (box.width || 1) - 1)} ${1 + p * (to.box.height / (box.height || 1) - 1)}`;
  };
}
