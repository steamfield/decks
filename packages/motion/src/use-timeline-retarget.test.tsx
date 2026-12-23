/** Click travel on a controlled GSAP clock. */
import { screen } from "@testing-library/react";
import { StrictMode, useLayoutEffect, useState } from "react";
import { expect, it } from "vitest";
import { useTimeline, useTween } from "./index";
import { setupMotion, tick } from "./motion.test-support";

function Track({ seconds = 0.6, ease = "none" }) {
  const point = useTween({ x: 0 });
  useTimeline((tl, beat) => {
    beat(0);
    for (let i = 1; i <= 3; i++) {
      tl.to(point, { x: i * 600, duration: seconds, ease });
      beat(i);
    }
  });
  return <output>{Math.round(point.x)}</output>;
}

const position = () => Number(screen.getByRole("status").textContent);

it("keeps the incoming speed and reaches the third beat within its duration", async () => {
  const view = await setupMotion(Track);
  await view.next();
  await tick(0.184);
  expect(position()).toBe(184);
  await tick(0.016);
  expect(position()).toBe(200);
  await view.next();
  await tick(0.016);
  expect(position()).toBe(216);
  await view.next();
  await tick(0.6);
  expect(position()).toBe(1800);
});

it("leaves a settled pose within 50 ms and finishes Back in 300 ms", async () => {
  const view = await setupMotion(() => <Track ease="deckSettle" />, { click: 1 });
  await view.previous();
  await tick(0.05);
  expect(position()).toBeLessThan(590);
  expect(position()).toBeGreaterThan(0);
  await tick(0.25);
  expect(position()).toBe(0);
});

it("keeps a short Back within the authored duration", async () => {
  const view = await setupMotion(() => <Track seconds={0.12} />, { click: 1 });
  await view.previous();
  await tick(0.12);
  expect(position()).toBe(0);
});

function Consumer({ refs }: { refs: ReturnType<typeof useTimeline>[] }) {
  const [length, change] = useState(1);
  const ref = useTimeline(
    (tl, beat) => {
      beat(0);
      tl.to({ x: 0 }, { x: 1, duration: length });
      beat(1);
    },
    [length],
  );
  useLayoutEffect(() => {
    refs.push(ref);
  });
  return (
    <button type="button" onClick={() => change(2)}>
      Rebuild
    </button>
  );
}
it("publishes the rebuilt timeline through the same ref and clears it on unmount", async () => {
  const refs: ReturnType<typeof useTimeline>[] = [];
  const view = await setupMotion(() => (
    <StrictMode>
      <Consumer refs={refs} />
    </StrictMode>
  ));
  const ref = refs.at(-1);
  expect(ref?.current?.duration()).toBe(1);
  await view.user.click(screen.getByText("Rebuild"));
  expect(refs.at(-1)).toBe(ref);
  expect(ref?.current?.duration()).toBe(2);
  view.unmount();
  expect(ref?.current).toBeNull();
});

it.each(["a clamp", "an empty hold"])(
  "keeps moving through %s at the same target time",
  async (kind) => {
    const point = { x: 0 };
    const view = await setupMotion(() => {
      useTimeline((tl, beat) => {
        beat(0);
        tl.to(point, { x: 600, duration: 0.6, ease: "none" });
        beat(1);
        if (kind === "an empty hold") beat(2);
      });
      return null;
    });
    await view.next();
    await tick(0.1);
    await view.next();
    expect(point.x).toBe(100);
    await tick(0.1);
    expect(point.x).toBe(200);
    await tick(0.4);
    expect(point.x).toBe(600);
  },
);

it.each([
  [0.1, 0.1],
  [0.29, 0.04],
] as const)(
  "turns forward at %s seconds into Back without entering the beat below",
  async (elapsed, sample) => {
    const view = await setupMotion(Track, { click: 2 });
    await view.previous();
    await tick(elapsed);
    await view.next();
    await tick(sample);
    expect(position()).toBeGreaterThan(600);
    await tick(0.6 - sample);
    expect(position()).toBe(1200);
  },
);

it("turns back during forward travel without entering the beat above", async () => {
  const view = await setupMotion(Track);
  await view.next();
  await tick(0.59);
  await view.previous();
  await tick(0.04);
  expect(position()).toBeLessThan(600);
  await tick(0.26);
  expect(position()).toBe(0);
});
