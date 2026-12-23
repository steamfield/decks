/** Classic playback keeps the original count curve and instant reset. */
import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { CountUp, duration, ease, gsap } from "./index";
import { setupMotion, tick } from "./motion.test-support";

beforeEach(() => {
  document.documentElement.dataset.deckMotionStyle = "classic";
  return () => {
    delete document.documentElement.dataset.deckMotionStyle;
  };
});

it("counts forward on settle in classic mode", async () => {
  const view = await setupMotion(() => <CountUp at={1} to={100} />);
  await view.next();
  await tick(duration.slow / 4);
  expect(
    screen.getByText(String(Math.round(100 * gsap.parseEase(ease.settle)(0.25)))),
  ).toBeVisible();
});

it("resets immediately on Back in classic mode", async () => {
  const view = await setupMotion(() => <CountUp at={1} to={100} />, { click: 1 });
  await view.previous();
  expect(screen.getAllByText("0")).toHaveLength(2);
});
