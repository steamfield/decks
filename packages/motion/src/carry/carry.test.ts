/** The track's budget and the bounds on the poses it samples. */
import { expect, it, onTestFinished } from "vitest";
import { carry } from "./carry";
import { typePose } from "./paint";
import { delay, end, figurePose } from "./timing";

function play(direction: "forward" | "backward") {
  const empty = () => ({
    root: document.createElement("section"),
    ground: document.createElement("div"),
    pieces: [],
  });
  return carry({
    from: empty(),
    to: empty(),
    shared: new Map(),
    direction,
    budgetMs: direction === "forward" ? 1500 : 300,
    restore() {},
  });
}

it("raises a figure continuously without passing its mark", () => {
  const heights = Array.from(
    { length: 67 },
    (_, frame) => figurePose((frame * end) / 66, true, false).offset,
  );
  expect(heights[0]).toBeGreaterThan(0);
  expect(heights.at(-1)).toBe(0);
  expect(heights).toEqual([...heights].sort((a, b) => b - a));
});

it("releases the chart while type is still arriving and skips the wait on Back", () => {
  const track = play("forward");
  expect(track.durationMs).toBeLessThanOrEqual(1100);
  expect(track.entranceAtMs).toBeGreaterThan(0);
  expect(track.entranceAtMs).toBeLessThan(track.durationMs);
  const back = play("backward");
  expect(back.entranceAtMs).toBe(0);
  expect(back.durationMs).toBeLessThanOrEqual(300);
});

it("lands the last of twelve lines with the last of five", () => {
  expect(delay(11, 12, false)).toBeGreaterThan(delay(0, 12, false));
  expect(delay(11, 12, false)).toBe(delay(4, 5, false));
});

it.each([1, -1])("limits a three-line item to one line of travel with sign %i", (sign) => {
  const el = document.createElement("li");
  document.body.append(el);
  onTestFinished(() => el.remove());
  el.style.lineHeight = "40px";
  el.style.clipPath = "none";
  const pose = typePose(
    { el, role: "item", box: { x: 0, y: 0, width: 300, height: 120 } },
    true,
    false,
    0,
    sign,
  );
  expect(pose(0).translate).toBe(`0 ${sign * 45}%`);
  expect(pose(end)).toEqual({ translate: "0 0%", clipPath: "none" });
});
