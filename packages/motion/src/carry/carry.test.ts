/** Sample the public track at fixed times, independent of the browser's frame clock. */
import type { Piece, Scene } from "@react-decks/runtime";
import { expect, it, onTestFinished } from "vitest";
import { carry } from "./carry";
import { wrapWords } from "./words";

function scene(role: Piece["role"], count = 1): Scene {
  const root = document.createElement("section");
  const pieces = Array.from({ length: count }, (_, i) => {
    const el = document.createElement(role === "figure" ? "figure" : "li");
    el.textContent = String(i);
    root.append(el);
    return { el, role, box: { x: 0, y: i * 40, width: 300, height: 40 } };
  });
  return { root, ground: document.createElement("div"), pieces };
}

function play(to: Scene, direction: "forward" | "backward" = "forward") {
  return carry({
    from: scene("item", 3),
    to,
    shared: new Map(),
    direction,
    budgetMs: direction === "forward" ? 1500 : 300,
    restore() {},
  });
}

it("raises a figure continuously without passing its mark", () => {
  const chart = scene("figure");
  const track = play(chart);
  const heights = Array.from({ length: 67 }, (_, frame) => {
    track.seek((frame * track.durationMs) / 66);
    return Number.parseFloat(chart.pieces[0]?.el.style.translate.split(" ").at(-1) ?? "");
  });
  expect(heights[0]).toBeGreaterThan(0);
  expect(heights.at(-1)).toBe(0);
  expect(heights).toEqual([...heights].sort((a, b) => b - a));
});

it("releases the chart while type is still arriving and skips the wait on Back", () => {
  const track = play(scene("figure"));
  expect(track.entranceAtMs).toBeGreaterThan(0);
  expect(track.entranceAtMs).toBeLessThan(track.durationMs);
  const back = play(scene("figure"), "backward");
  expect(back.entranceAtMs).toBe(0);
  expect(back.durationMs).toBeLessThanOrEqual(300);
});

it("lands the last of twelve lines with the last of five", () => {
  function pose(count: number) {
    const list = scene("item", count);
    const track = play(list);
    expect(track.durationMs).toBeLessThanOrEqual(1100);
    track.seek(600);
    const last = list.pieces.at(-1)?.el.style;
    expect(last?.translate).not.toBe(list.pieces[0]?.el.style.translate);
    const middle = last?.translate;
    track.seek(track.durationMs);
    expect(last?.translate).toBe("0px 0%");
    return middle;
  }
  expect(pose(12)).toEqual(pose(5));
});

it("restores the original text node on disposal", () => {
  const el = document.createElement("h1");
  const text = document.createTextNode("The last boat");
  el.append(text);
  const split = wrapWords(el, text);
  expect(el.textContent).toBe(text.data);
  expect(text.parentNode).toBeNull();
  split.dispose();
  expect(el.firstChild).toBe(text);
  expect(el.lastChild).toBe(text);
});

it("stops moving a heading immediately when React edits the retained text", async () => {
  const el = document.createElement("h1");
  const text = document.createTextNode("The last boat");
  el.append(text);
  const split = wrapWords(el, text);
  text.data = "The next boat";
  await Promise.resolve();
  expect(el.firstChild).toBe(text);
  expect(el.textContent).toBe("The next boat");
  split.dispose();
});

it.each(["forward", "backward"] as const)(
  "limits a three-line item to one line of travel %s",
  (direction) => {
    const list = scene("item");
    const item = list.pieces[0];
    if (!item) throw new Error("Missing list item");
    document.body.append(list.root);
    onTestFinished(() => list.root.remove());
    item.el.style.lineHeight = "40px";
    const tall = { ...item, box: { ...item.box, height: 120 } };
    const track = play({ ...list, pieces: [tall] }, direction);
    track.seek(0);
    const sign = direction === "forward" ? 1 : -1;
    expect(item.el.style.translate).toBe(`0px ${sign * 45}%`);
    track.seek(track.durationMs);
    expect(item.el.style.translate).toBe("0px 0%");
    expect(item.el.style.clipPath).toBe("none");
  },
);
