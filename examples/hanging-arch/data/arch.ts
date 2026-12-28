/**
 * The figures and the quotation in the talk. Sources and the exact excerpts are in ../data-sources.md.
 * Retrieved 2026-12-27.
 */
import { RADIUS, STONES, THICKNESS } from "../scene/shape";

/** Set by the model itself, scene/shape.ts. */
export const stones = STONES;
export const ourThickness = Math.round((THICKNESS / RADIUS) * 100);

/** Least thickness of a complete half-circle arch over its middle radius: Rizzi, Rusconi, Cocchetti 2014. */
export const leastThicknessRatio = 0.1074;
export const leastThickness = Math.round(leastThicknessRatio * 100);

/** Robert Hooke's solution to his 1675 anagram, printed after his death. Usual English translation. */
export const hooke = {
  words: "As hangs the flexible line, so but inverted will stand the rigid arch.",
  by: "Robert Hooke",
  year: 1705,
};
