/**
 * An ideal wheel that rolls without slipping inside a fixed ring, 2026-12-27. Lengths are drawing units,
 * angles are in radians and clockwise, and y points down. See data-sources.md and scripts/measure.ts.
 */

/** The ring's radius, and the wheel's. */
export const ring = 440;
export const radius = ring / 2;
/** How far from the hub the pin is when it draws the ellipse. */
export const inset = radius / 2;
/** Pins on the rim on the last slide. */
export const pins = 8;
export const turn = 2 * Math.PI;
/** How far the wheel turns for each radian that its hub travels round the ring. Negative is backwards. */
export const spin = -(ring - radius) / radius;

/**
 * Where the hub (`x`, `y`) and a pin (`px`, `py`) are when the hub is at `angle`. The pin is `distance`
 * from the hub, and `offset` round the wheel from the marked spoke.
 */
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
