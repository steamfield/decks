/** Travel with a single copy above the two scenes. */
import type { Piece, SlideChange } from "@react-decks/runtime";
import { displacement } from "./paint";
import { flight } from "./timing";

// Under the arriving slide's above layer and credit (layers.css), over everything else.
const foreground = 2147482000;

function content({ el, box }: Piece, scale: number) {
  if (!el.textContent?.trim() || el instanceof SVGElement) return box;
  const range = document.createRange();
  range.selectNodeContents(el);
  const rect = range.getBoundingClientRect();
  const frame = el.getBoundingClientRect();
  return {
    x: box.x + (rect.x - frame.x) / scale,
    y: box.y + (rect.y - frame.y) / scale,
    width: rect.width / scale,
    height: rect.height / scale,
  };
}

function route(from: Piece, to: Piece, scale: number) {
  const start = content(from, scale);
  const finish = content(to, scale);
  const dx = finish.x - start.x;
  const dy = finish.y - start.y;
  const bend = 0.08 * (dx < 0 ? -1 : 1);
  const local = displacement(from.el, scale);
  const width = finish.width / (start.width || 1);
  const height = from.el.textContent?.trim() ? width : finish.height / (start.height || 1);
  const style = getComputedStyle(from.el);
  const position = style.position === "static" ? "relative" : style.position;
  const [tx = "0px", ty = "0px"] = style.translate === "none" ? [] : style.translate.split(" ");
  const [sx = "1", sy = sx] = style.scale === "none" ? [] : style.scale.split(" ");
  return (time: number) => {
    const p = flight(time);
    const arc = bend * Math.sin(Math.PI * p);
    const growX = p * (width - 1);
    const growY = p * (height - 1);
    const { x, y } = local(
      dx * p + dy * arc - (start.x - from.box.x) * growX,
      dy * p - dx * arc - (start.y - from.box.y) * growY,
    );
    return {
      transformBox: "fill-box",
      transformOrigin: "0 0",
      zIndex: foreground,
      position,
      translate: `calc(${tx} + ${x}px) calc(${ty} + ${y}px)`,
      scale: `${Number(sx) * (1 + growX)} ${Number(sy) * (1 + growY)}`,
    };
  };
}

/** Lift the source's stacking contexts and open clipping ancestors for the flight. */
export function shared(
  change: SlideChange,
  scale: number,
  animate: (el: Element, pose: (time: number) => Keyframe, composite: CompositeOperation) => void,
) {
  const raised = new Set<Element>();
  for (const { from, to } of change.shared.values()) {
    animate(to.el, () => ({ opacity: 0 }), "replace");
    animate(from.el, route(from, to, scale), "replace");
    for (let el = from.el.parentElement; el && el !== change.from.root; el = el.parentElement) {
      if (raised.has(el)) continue;
      raised.add(el);
      const style = getComputedStyle(el);
      const layer: Keyframe = {};
      if (style.overflow !== "visible") layer.overflow = "visible";
      if (style.clipPath !== "none") layer.clipPath = "none";
      if (style.position !== "static" || style.transform !== "none") layer.zIndex = foreground;
      if (Object.keys(layer).length) animate(el, () => layer, "replace");
    }
  }
}
