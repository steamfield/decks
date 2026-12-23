/** Inline poses owned by the live track. */
import type { Piece, SlideChange } from "@react-decks/runtime";
import { rise } from "../tokens";
import { figurePose, flight } from "./timing";

/** Countertranslate the clip so the aperture stays fixed on the page. */
export function mask(el: Piece["el"], offset: number) {
  const y = rise.clear * offset;
  const bleed = 15;
  el.style.translate = `0 ${y}%`;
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
