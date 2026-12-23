/** Which clicks make a number count, and what classic playback keeps. */
import { act, screen } from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import { CountUp, duration, ease, gsap } from "./index";
import { setupMotion, tick } from "./motion.test-support";

function classic() {
  document.documentElement.dataset.deckMotionStyle = "classic";
  onTestFinished(() => {
    delete document.documentElement.dataset.deckMotionStyle;
  });
}
const shown = () => Number(screen.getAllByText(/^\d+$/).at(-1)?.textContent);

it("keeps counting when the next click comes before it lands", async () => {
  const view = await setupMotion(() => <CountUp at={1} to={900} />);
  await view.next();
  await tick(0.2);
  const midway = shown();
  await view.next();
  expect(shown()).toBe(midway);
  await tick(0.1);
  expect(shown()).toBeGreaterThan(midway);
  expect(shown()).toBeLessThan(900);
  await tick(0.3);
  expect(shown()).toBe(900);
});

it("shows the starting number at once on a slide reached again at its first click", async () => {
  const view = await setupMotion(() => <CountUp at={1} to={900} />, { click: 1 });
  await act(async () => view.store.dispatch({ type: "go", slide: 2 }));
  await act(async () => view.store.dispatch({ type: "go", slide: 1, click: 0 }));
  expect(shown()).toBe(0);
});

it("counts forward on settle in classic mode", async () => {
  classic();
  const view = await setupMotion(() => <CountUp at={1} to={100} />);
  await view.next();
  await tick(duration.slow / 4);
  expect(
    screen.getByText(String(Math.round(100 * gsap.parseEase(ease.settle)(0.25)))),
  ).toBeVisible();
});

it("resets immediately on Back in classic mode", async () => {
  classic();
  const view = await setupMotion(() => <CountUp at={1} to={100} />, { click: 1 });
  await view.previous();
  expect(screen.getAllByText("0")).toHaveLength(2);
});
