import { duration } from "@react-decks/motion";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { DataTemplate } from "./data-template";

beforeEach(() => installTheme(resolveTheme()));

function show(build: "steps" | "focus" | "together", at = 0) {
  return setup(() => (
    <DataTemplate
      template="line-trend"
      build={build}
      at={at}
      title="Both routes lost riders"
      x={["Jan", "Feb"]}
      series={[
        { label: "Harbour", values: [50, 1] },
        { label: "River", values: [20, 0] },
      ]}
      source="Monthly boardings"
    />
  ));
}

it("shows the heading throughout the panel fade without clipping the frame", async () => {
  installTheme(resolveTheme({ data: { "text-step-back": "0" } }));
  await show("steps");
  const title = screen.getByText("Both routes lost riders");
  const panel = screen.getByRole("figure").firstElementChild;
  if (!panel) throw new Error("Missing chart panel");
  const checkFrame = () => {
    expect(getComputedStyle(panel).clipPath).toBe("none");
    expect(title).toBeVisible();
    return Number(getComputedStyle(panel).opacity);
  };
  const start = checkFrame();
  await tick(duration.base / 2);
  const middle = checkFrame();
  await tick(duration.base / 2);
  expect(start).toBeGreaterThanOrEqual(0.6);
  expect(middle).toBeGreaterThan(start);
  expect(middle).toBeLessThan(1);
  expect(checkFrame()).toBe(1);
});

it.each(["focus", "together"] as const)(
  "%s shows both names as the tips land during the last stretch of the wipe",
  async (build) => {
    await show(build);
    await tick(duration.slow - duration.quick / 2);
    for (const label of ["Harbour", "River"]) expect(screen.getByText(label)).not.toBeVisible();
    await tick(duration.quick);
    for (const label of ["Harbour", "River"]) expect(screen.getByText(label)).toBeVisible();
  },
);

it("moves the earlier name only as the next one arrives, then restores it on Back", async () => {
  const view = await show("steps", 1);
  const title = screen.getByText("Both routes lost riders");
  const first = screen.getByText("Harbour").parentElement;
  const second = screen.getByText("River");
  expect(title).not.toBeVisible();
  await view.next();
  await tick(duration.base + duration.slow);
  expect(first).toHaveStyle({ top: "98%" });
  await view.next();
  await tick(duration.slow - duration.quick / 2);
  expect(first).toHaveStyle({ top: "98%" });
  expect(second).not.toBeVisible();
  await tick(duration.quick);
  expect(first).not.toHaveStyle({ top: "98%" });
  expect(second).toBeVisible();
  await tick(duration.slow);
  expect(first).toHaveStyle({ top: "88%" });
  await view.previous();
  await tick(duration.slow);
  expect(first).toHaveStyle({ top: "98%" });
  expect(second).not.toBeVisible();
  await view.previous();
  await tick(duration.base + duration.slow);
  expect(title).not.toBeVisible();
});
