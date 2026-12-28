import { inset, pins, position, radius, ring, spin, turn } from "../data/wheel";

const samples = Array.from({ length: 3600 }, (_, i) => (i * turn) / 3600);
console.log({ ring, radius, spin, contactSpeed: ring - radius + spin * radius });
for (const d of [radius, inset]) {
  const path = samples.map((a) => position(a, d));
  console.log({
    distance: d,
    hubHeight: Math.max(...path.map((p) => p.y)),
    pinWidth: Math.max(...path.map((p) => p.px)) - Math.min(...path.map((p) => p.px)),
    pinHeight: Math.max(...path.map((p) => p.py)) - Math.min(...path.map((p) => p.py)),
  });
}
for (let i = 0; i < pins; i++) {
  const offset = (i * turn) / pins;
  const errors = samples.map((a) => {
    const { px, py } = position(a, radius, offset);
    return Math.abs(py * Math.cos(offset / 2) - px * Math.sin(offset / 2));
  });
  console.log(i, "max distance from diameter", Math.max(...errors));
}
