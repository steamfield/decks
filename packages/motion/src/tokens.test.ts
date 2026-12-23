import { expect, it } from "vitest";
import { CustomEase, duration, ease, gsap } from "./index";

// The curves RFC 0010 names for each role, copied from the motion-reel deck.
const curves = [
  [ease.snap, "M0,0 C0.06,0.6 0.12,0.9 0.3,0.97 0.5,1 0.72,1 1,1"],
  [ease.punch, "M0,0 C0.1,0.7 0.18,1.13 0.4,1.06 0.58,0.99 0.8,1 1,1"],
  [ease.leave, "M0,0 C0.3,-0.06 0.62,0.18 1,1"],
  [ease.slam, "0.76,0,0.24,1"],
] as const;

it.each(curves)("a tween on %s reads its curve's value at the midpoint", (name, curve) => {
  const target = { value: 0 };
  const tween = gsap.fromTo(
    target,
    { value: 0 },
    { value: 100, duration: duration.base, ease: name, paused: true },
  );
  tween.seek(duration.base / 2);
  // gsap renders a tweened number to six decimal places.
  expect(target.value).toBeCloseTo(100 * CustomEase.create(`${name}-reference`, curve)(0.5), 5);
  tween.kill();
});

it("keeps land and heavy monotone and gives soft one small overshoot", () => {
  const samples = (name: string) =>
    Array.from({ length: 1001 }, (_, i) => gsap.parseEase(name)(i / 1000));
  const soft = samples(ease.soft),
    land = samples(ease.land),
    heavy = samples(ease.heavy);
  for (const values of [soft, land, heavy]) {
    expect(values[0]).toBe(0);
    expect(values[100]).toBeLessThanOrEqual(0.35);
    expect(values.at(-1)).toBe(1);
  }
  for (const values of [land, heavy]) {
    expect(Math.max(...values)).toBe(1);
    expect(values).toEqual([...values].sort((a, b) => a - b));
  }
  expect(Math.max(...soft)).toBeGreaterThan(1);
  expect(Math.max(...soft)).toBeLessThanOrEqual(1.02);
  expect(heavy.findIndex((v) => v >= 0.5)).toBeGreaterThan(land.findIndex((v) => v >= 0.5));
});

it("switches already resolved curves to the classic roles", () => {
  const curves = [ease.soft, ease.land, ease.heavy].map((name) => gsap.parseEase(name));
  document.documentElement.dataset.deckMotionStyle = "classic";
  try {
    for (const t of [0.1, 0.5, 0.9]) {
      expect(curves.map((at) => at(t))).toEqual(
        [ease.snap, ease.snap, ease.slam].map((name) => gsap.parseEase(name)(t)),
      );
    }
  } finally {
    delete document.documentElement.dataset.deckMotionStyle;
  }
});
