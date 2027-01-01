/** A slide that drifts: when it moves, when it holds still, and what clicks and keys do to it. */
import { act, screen } from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import { Drift, useDrift } from "./index";
import { setupMotion, tick } from "./motion.test-support";

const path = {
  from: { zoom: 1, x: 0, y: 0 },
  to: { zoom: 1.5, x: 40, y: -20 },
  seconds: 60,
  easeIn: 0,
  easeOut: 0,
};
// The browser writes a zero y by leaving it out.
const start = "translate(0px) scale(1)";

const Slide = () => (
  <Drift {...path}>
    <p>Harbour</p>
  </Drift>
);
const Scene = () => {
  const drift = useDrift();
  return <output>{drift ? `to ${drift.to.zoom}` : "still"}</output>;
};

const Both = () => (
  <>
    <Slide />
    <Scene />
  </>
);

function pose() {
  const layer = screen.getByText("Harbour").parentElement;
  if (!layer) throw new Error("The slide has no layer to move.");
  return layer.style.transform;
}

/** What the page says about drifting, put back after the test. */
const setDrift = (value: string) =>
  act(async () => document.documentElement.setAttribute("data-deck-drift", value));
function restoreDrift() {
  onTestFinished(() => document.documentElement.removeAttribute("data-deck-drift"));
}

it("moves for as long as the slide is up, out and back, and a click doesn't start it over", async () => {
  const view = await setupMotion(Slide);
  expect(pose()).toBe(start);
  await tick(30);
  expect(pose()).toBe("translate(20px, -10px) scale(1.25)");
  await view.next();
  expect(pose()).toBe("translate(20px, -10px) scale(1.25)");
  await tick(30);
  expect(pose()).toBe("translate(40px, -20px) scale(1.5)");
  await tick(30);
  expect(pose()).toBe("translate(20px, -10px) scale(1.25)");
  await tick(30);
  expect(pose()).toBe(start);
  await tick(30);
  expect(pose()).toBe("translate(20px, -10px) scale(1.25)");
});

it("goes in from the slide's own framing on an odd slide", async () => {
  await setupMotion(() => (
    <Drift>
      <p>Harbour</p>
    </Drift>
  ));
  expect(pose()).toBe(start);
  await tick(60);
  expect(pose()).toBe("translate(24px, 12px) scale(1.05)");
});

it("starts over when the slide is shown again", async () => {
  const view = await setupMotion(Slide);
  await tick(30);
  await view.user.keyboard("{ArrowDown}");
  await tick(5);
  expect(pose()).toBe(start);
  await view.user.keyboard("{ArrowUp}");
  expect(pose()).toBe(start);
  await tick(30);
  expect(pose()).toBe("translate(20px, -10px) scale(1.25)");
});

it.each(["instant", "presenter", "preview", "overview", "print"] as const)(
  "leaves the slide as it is laid out, and tells a scene to hold still (%s)",
  async (mode) => {
    await setupMotion(Both, {
      context: mode === "instant" ? "slide" : mode,
      instant: mode === "instant",
    });
    await tick(30);
    expect(pose()).toBe("");
    expect(screen.getByText("still")).toBeVisible();
  },
);

it("goes back to the layout when the page turns drift off, and carries on when it's turned on", async () => {
  restoreDrift();
  await setupMotion(Both);
  await tick(30);
  expect(screen.getByText("to 1.05")).toBeVisible();
  await setDrift("off");
  await tick(30);
  expect(pose()).toBe("");
  expect(screen.getByText("still")).toBeVisible();
  await setDrift("on");
  expect(screen.getByText("to 1.05")).toBeVisible();
  await tick(30);
  expect(pose()).toBe("translate(40px, -20px) scale(1.5)");
});

it("throws when only one of its two poses is given", async () => {
  const view = await setupMotion(() => <Drift to={path.to} />, { error: true });
  expect(view.errors).toEqual([new Error("Drift needs both from and to, or neither.")]);
});

it("names a time that can't be used as it was given", async () => {
  const view = await setupMotion(() => <Drift seconds={Number.POSITIVE_INFINITY} />, {
    error: true,
  });
  expect(view.errors).toEqual([new Error("Drift seconds must be above 0, got Infinity")]);
});
