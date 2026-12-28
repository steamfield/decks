// Ideal rolling model, 2026-12-27. See data-sources.md and scripts/measure.ts.
export const ring = 440;
export const radius = ring / 2;
export const inset = radius / 2;
export const pins = 8;
export const turn = 2 * Math.PI;
export const spin = -(ring - radius) / radius;

export function position(angle: number, distance = radius, offset = 0) {
  const x = (ring - radius) * Math.cos(angle);
  const y = (ring - radius) * Math.sin(angle);
  return {
    x,
    y,
    px: x + distance * Math.cos(spin * angle + offset),
    py: y + distance * Math.sin(spin * angle + offset),
  };
}
