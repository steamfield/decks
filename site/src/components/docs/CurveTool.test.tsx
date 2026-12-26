import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { installMotionPreference } from "../../scripts/site.test-support";
import { CurveTool } from "./CurveTool";

beforeEach(() => installMotionPreference(true));

/** The heights along the drawn curve, as fractions of the move: 0 at the start, 1 on the mark. */
function drawnCurve() {
  const plot = screen.getByRole("img", { name: /curve: progress/ });
  const [mark = 0, start = 0] = [...plot.querySelectorAll("line")].map((line) =>
    Number(line.getAttribute("y1")),
  );
  const path = plot.querySelector("path")?.getAttribute("d") ?? "";
  return Array.from(path.matchAll(/ (-?[\d.]+)/g), (y) => (start - Number(y[1])) / (start - mark));
}
const pick = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
const plate = () => document.querySelector<HTMLElement>(".curve-tool-plate");

it("draws the curve that was picked", () => {
  render(<CurveTool />);
  pick("draw");
  // cubic-bezier(0.65, 0, 0.35, 1) is slow, then fast, then slow, and half way at half time.
  const draw = drawnCurve();
  expect(draw[60]).toBeCloseTo(0.5, 1);
  expect(draw[12]).toBeLessThan(0.05);
  pick("land");
  expect(Math.max(...drawnCurve())).toBeLessThan(1.005);
  // The guide's token table: soft "passes its mark by 1.5%".
  pick("soft");
  expect(Math.max(...drawnCurve())).toBeCloseTo(1.015, 2);
  pick("spring()");
  expect(Math.max(...drawnCurve())).toBeGreaterThan(1.05);
});

it("moves the plate on a pick when motion is allowed", () => {
  installMotionPreference(false);
  render(<CurveTool />);
  pick("heavy");
  expect(plate()?.style.left).toBe("0%");
});

it("leaves the plate alone on a pick under reduced motion, and moves it on Play", () => {
  render(<CurveTool />);
  pick("heavy");
  expect(plate()?.style.left).toBe("");
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  expect(plate()?.style.left).toBe("0%");
});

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
