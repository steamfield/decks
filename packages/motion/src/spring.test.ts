/** The CSS and gsap sides of an author-defined spring. */
import { expect, it } from "vitest";
import { gsap, spring } from "./index";

it.each([0, 0.3, 0.999])("shares samples and lands exactly with bounce %s", (bounce) => {
  const curve = spring({ duration: 0.8, bounce });
  expect(curve.duration).toBe(0.8);
  expect(curve.css).toMatch(/^linear\(.*\)$/);
  const samples = curve.css.slice(7, -1).split(",").map(Number);
  const at = gsap.parseEase(curve.ease);
  expect(at(0)).toBe(0);
  expect(at(1)).toBe(1);
  expect(at(0.01)).toBeLessThan(at(0.05) / 2);
  expect(Math.max(...samples) > 1).toBe(bounce > 0);
  for (const [i, v] of samples.entries()) expect(at(i / (samples.length - 1))).toBeCloseTo(v, 10);
});

it.each([0, -1, NaN, Infinity])("rejects duration %s", (duration) => {
  expect(() => spring({ duration })).toThrow(String(duration));
});
it.each([-0.01, 1, NaN, Infinity])("rejects bounce %s", (bounce) => {
  expect(() => spring({ duration: 1, bounce })).toThrow(String(bounce));
});
