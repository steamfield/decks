import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { installMotionPreference } from "../../scripts/site.test-support";
import { CurveTool } from "./CurveTool";

beforeEach(() => installMotionPreference(true));

it("draws the picked token's curve and shows the line that uses it", () => {
  render(<CurveTool />);
  fireEvent.click(screen.getByRole("radio", { name: "heavy" }));
  expect(screen.getByRole("img", { name: /^The heavy curve/ })).toBeInTheDocument();
  expect(
    screen.getByText("gsap.to(card, { x: 400, ease: ease.heavy, duration: duration.long });"),
  ).toBeInTheDocument();
});

it("switches to a spring when a slider moves, with the values in its line", () => {
  render(<CurveTool />);
  fireEvent.change(screen.getByRole("slider", { name: /^bounce/ }), { target: { value: "0.2" } });
  expect(screen.getByRole("radio", { name: "spring()" })).toBeChecked();
  expect(
    screen.getByText("const move = spring({ bounce: 0.2, duration: 0.8 });"),
  ).toBeInTheDocument();
});

it.each([
  { bounce: "0", duration: "0.1" },
  { bounce: "0.95", duration: "2" },
])("draws the spring at the sliders' ends: bounce $bounce, duration $duration", (ends) => {
  render(<CurveTool />);
  for (const [name, value] of Object.entries(ends))
    fireEvent.change(screen.getByRole("slider", { name: new RegExp(`^${name}`) }), {
      target: { value },
    });
  const path = screen.getByRole("img", { name: /^The spring curve/ }).querySelector("path");
  expect(path?.getAttribute("d")).toMatch(/^M0\.0 [\d.]+(?:L[\d.]+ -?[\d.]+){120}$/);
});
