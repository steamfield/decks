import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CanvasFit } from "./CanvasFit";

// The scale and canvas size come from a laid-out deck: e2e/docs-tools.spec.ts reads them.
const props = {
  src: "/d/guide-demos/index.html",
  poster: { base: "/posters/theme-planes", width: 1920, height: 1080 },
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("gives the slide the window a preset or the slider asks for", () => {
  render(<CanvasFit {...props} />);
  fireEvent.click(screen.getByRole("radio", { name: "4:3" }));
  expect(
    screen.getByRole("img", { name: "A slide in a window 1600 by 1200 pixels" }),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByRole("slider", { name: "Window width" }), {
    target: { value: "800" },
  });
  expect(
    screen.getByRole("img", { name: "A slide in a window 800 by 1200 pixels" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "4:3" })).not.toBeChecked();
});

it("links to the deck when it never answers", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  render(<CanvasFit {...props} />);
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(screen.getByRole("alert")).toHaveTextContent("The deck did not load.");
  expect(screen.getByRole("link", { name: "Open it on its own page" })).toHaveAttribute(
    "href",
    "/d/guide-demos/index.html",
  );
});
