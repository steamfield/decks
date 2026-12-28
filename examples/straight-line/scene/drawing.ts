import { pins, position, radius, ring, spin, turn } from "../data/wheel";
import { accents, surfaces, text } from "../theme.json";

const { blue, "blue-soft": wash, rose, amber } = accents;
const { canvas: paper, surface } = surfaces;
const ink = text.primary;

function oval(x: number, y: number, r: number, h = r) {
  return `M${x - r} ${y}a${r} ${h} 0 1 0 ${2 * r} 0a${r} ${h} 0 1 0 ${-2 * r} 0Z`;
}

function scaleMarks(r: number, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const a = (i * turn) / count;
    const end = r + (i % 5 ? 12 : 26);
    return `M${r * Math.cos(a)} ${r * Math.sin(a)} L${end * Math.cos(a)} ${end * Math.sin(a)}`;
  }).join("");
}

const marks = scaleMarks(ring + 22, 120);
const wheelMarks = scaleMarks(radius - 34, 60);

type Transform = [number, number, number];

/** What the wheel shows besides itself. Each slide has its own. */
export type View = "line" | "orbit" | "heights" | "ellipse" | "diameters";

/**
 * The shapes to paint, back to front, with the ring's middle at 0, 0. An empty `fill` or `stroke` paints
 * none, and `transform` is x, y and a turn. The live wheel and the still both draw this list.
 */
export function drawing(view: View, angle: number, distance: number) {
  const { x, y, px, py } = position(angle, distance);
  const paths: { d: string; fill: string; stroke: string; width: number; transform: Transform }[] =
    [];
  function add(d: string, fill = "", stroke = "", width = 0, transform: Transform = [0, 0, 0]) {
    paths.push({ d, fill, stroke, width, transform });
  }

  add(oval(0, 0, ring + 60), paper, blue, 2);
  add(marks, "", blue, 3);
  add(oval(0, 0, ring + 9), surface, ink, 18);
  const wheel: Transform = [x, y, angle * spin];
  add(oval(x, y, radius - 4), wash, blue, 8);
  if (view !== "heights" && view !== "diameters") {
    add(wheelMarks, "", blue, 3, wheel);
    add(oval(x, y, radius - 40), "", blue, 2);
  }
  if (view === "orbit") {
    add(oval(0, 0, ring - radius), "", ink, 4);
    add("M25 236L-14 220L25 204Z", ink);
    add("M0 -138 A138 138 0 0 0 -138 0", "", rose, 8, wheel);
    add("M-154 -8L-138 24L-122 -8Z", rose, "", 0, wheel);
  }
  if (view === "heights") {
    add(`M0 0L${x} ${y}L${px} ${py}`, "", ink, 12);
    add(`M0 0V${y}H${px}V0`, "", blue, 3);
    add(`M-12 ${y / 2}h24 M${px - 12} ${y / 2}h24`, "", blue, 5);
  }
  if (view === "diameters") {
    for (let i = 1; i < pins; i++) {
      add(`M${-ring} 0H${ring}`, "", blue, 3, [0, 0, (turn * i) / (2 * pins)]);
    }
  }
  if (view !== "heights" && view !== "diameters") {
    add(`M0 0H${radius}`, "", ink, 12, wheel);
  }
  if (view !== "orbit") {
    const trace =
      distance === radius
        ? `M${-ring} 0H${ring}`
        : oval(0, 0, radius + distance, radius - distance);
    add(trace, "", rose, 7);
  }
  if (view === "heights") add(oval(0, 0, 12), ink);
  add(oval(x, y, 26), amber, ink, 7);
  add(oval(x, y, 8), ink);
  if (view === "diameters") {
    for (let i = 1; i < pins; i++) {
      const p = position(angle, radius, (i * turn) / pins);
      add(oval(p.px, p.py, 19), rose, surface, 5);
    }
  }
  add(oval(px, py, 28), rose, surface, 6);
  add(oval(px, py, 10), surface);
  return paths;
}

/** Where the wheel stands in every still, and where it starts to roll. */
export const startAngle = -0.91;
