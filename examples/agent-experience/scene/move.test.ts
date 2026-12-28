import { describe, expect, it } from "vitest";
import { LIGHTS } from "./light";
import { moveBetween, pose, sortSurface } from "./move";
import { type Line, type Opening, type Scene, WALL } from "./scene";

const line = (text: string, x = 100): Line => ({
  text,
  x,
  y: 200,
  font: "620 40px sans-serif",
  spacing: 0,
  color: "white",
});
const hole = (id: string, changes: Partial<Opening> = {}): Opening => ({
  id,
  x: 100,
  y: 300,
  w: 200,
  h: 100,
  open: 1,
  tint: [1, 1, 1],
  recess: false,
  ...changes,
});
const scene = (changes: Partial<Scene> = {}): Scene => ({
  wall: 0,
  sunrise: false,
  light: LIGHTS.morning,
  openings: [],
  cut: [],
  solid: [],
  painted: [],
  ...changes,
});
const between = (from: Scene, to: Scene, t: number) => pose(from, to, moveBetween(from, to), t);
const boxes = (openings: readonly Omit<Opening, "recess">[]) =>
  openings
    .filter(({ h, open }) => h > 0 && open > 0)
    .map(({ id, x, y, w, h }) => ({ id, x, y, w, h }))
    .sort((a, b) => a.id.localeCompare(b.id));

describe("which move joins two states", () => {
  it.each([
    ["the first state", undefined, 0, "rise"],
    ["the same wall", 1, 1, "reshape"],
    ["the next wall", 1, 2, "walk"],
    ["the wall before", 2, 1, "walk"],
    ["a wall further away", 0, 2, "reshape"],
  ])("%s", (_, from, to, kind) => {
    const before = from === undefined ? undefined : scene({ wall: from });
    expect(moveBetween(before, scene({ wall: to }))).toBe(kind);
  });
});

describe("a move's ends", () => {
  const from = scene({ openings: [hole("a"), hole("gone")], cut: [line("before")] });
  it.each([
    ["reshape", 0],
    ["walk", 1],
  ])("a %s starts as the old state and ends as the new one", (_, wall) => {
    const to = scene({
      wall,
      light: LIGHTS.noon,
      openings: [hole("a", { x: 900, w: 400 }), hole("fresh", { y: 600 })],
      cut: [line("after")],
    });
    const visible = (openings: ReturnType<typeof boxes>) =>
      openings.filter(({ x }) => x > -WALL / 2 && x < WALL / 2);
    const start = between(from, to, 0);
    const end = between(from, to, 1);
    expect(visible(boxes(start.openings))).toEqual(boxes(from.openings));
    expect(visible(boxes(end.openings))).toEqual(boxes(to.openings));
    expect([start.light, end.light]).toEqual([from.light, to.light]);
    expect([start.walked, end.walked]).toEqual([0, wall * WALL]);
  });

  it("ends a rise as the state itself, with its words up", () => {
    const to = scene({ sunrise: true, openings: [hole("a")], painted: [line("title")] });
    const end = pose(undefined, to, "rise", 1);
    expect(end.light).toEqual(to.light);
    expect(end.arriving.here).toBe(1);
    expect(pose(undefined, to, "rise", 0).light.sunlight).toBe(0);
  });
});

describe("a reshape", () => {
  it("carries an opening both states have from its old box and tint to its new ones", () => {
    const from = scene({ openings: [hole("a", { x: 100, tint: [0, 0, 1] })] });
    const to = scene({ openings: [hole("a", { x: 500, tint: [0, 1, 0] })] });
    const [middle] = between(from, to, 0.4).openings;
    expect(middle?.x).toBeGreaterThan(100);
    expect(middle?.x).toBeLessThan(500);
    expect(middle?.tint[1]).toBeGreaterThan(0);
    expect(middle?.tint[1]).toBeLessThan(1);
  });

  it("shuts what is leaving before anything new opens", () => {
    const from = scene({ openings: [hole("old")] });
    const to = scene({ openings: [hole("new")] });
    for (let t = 0; t <= 1; t += 0.05)
      expect(boxes(between(from, to, t).openings).length, `at ${t}`).toBeLessThanOrEqual(1);
  });

  it("keeps a grid's holes open when both states light them, and opens the rest in turn", () => {
    const cells = { columns: 4, rows: 1, w: 10, h: 10 };
    const from = scene({ openings: [hole("bar", { cells: { ...cells, lit: [0] } })] });
    const to = scene({ openings: [hole("bar", { cells: { ...cells, lit: "all" } })] });
    const openness = (t: number) => {
      const [bar] = between(from, to, t).openings;
      return [0, 1, 2, 3].map((k) => bar?.cell?.(k).open);
    };
    expect(openness(0)).toEqual([1, 0, 0, 0]);
    expect(openness(1)).toEqual([1, 1, 1, 1]);
    const [first, second = 0, third = 0, last = 0] = openness(0.5);
    expect(first).toBe(1);
    expect(second).toBeGreaterThan(third);
    expect(third).toBeGreaterThan(last);
  });

  it("never has a plain hole open ahead of a grid that is as new as it is", () => {
    const cells = { columns: 4, rows: 1, w: 10, h: 10, lit: "all" } as const;
    const to = scene({ openings: [hole("grid", { cells }), hole("plain")] });
    for (let t = 0; t <= 1; t += 0.02) {
      const [grid, plain] = between(scene(), to, t).openings;
      if (plain?.h === 100) expect(grid?.cell?.(3).open, `at ${t}`).toBe(1);
    }
  });
});

describe("openings that change shape", () => {
  it("shrink out of the way before anything grows", () => {
    const from = scene({ openings: [hole("small", { w: 40 }), hole("large", { w: 900 })] });
    const to = scene({ openings: [hole("small", { w: 900 }), hole("large", { w: 40 })] });
    const width = (id: string, t: number) =>
      between(from, to, t).openings.find((opening) => opening.id === id)?.w;
    expect(width("large", 0.5)).toBeLessThan(100);
    expect(width("small", 0.4)).toBe(40);
  });

  it("join a grid's holes until they meet as one plain opening", () => {
    const cells = { columns: 4, rows: 1, w: 20, h: 100, lit: "all" } as const;
    const from = scene({ openings: [hole("a", { cells })] });
    const to = scene({ openings: [hole("a", { w: 800 })] });
    const [middle] = between(from, to, 0.3).openings;
    expect(middle?.cells?.w).toBeGreaterThan(20);
    expect(middle?.cell?.(3).open).toBe(1);
    expect(between(from, to, 1).openings[0]?.cells).toBeUndefined();
  });
});

describe("a walk", () => {
  it("keeps each wall's hour on its own side of the edge between them", () => {
    const dawn = scene({ wall: 0, light: LIGHTS.dawn });
    const noon = scene({ wall: 1, light: LIGHTS.noon });
    expect(between(dawn, noon, 0.5).hours).toEqual([LIGHTS.dawn, LIGHTS.noon]);
    expect(between(noon, dawn, 0.5).hours).toEqual([LIGHTS.dawn, LIGHTS.noon]);
    expect(between(dawn, noon, 0.2).edge).toBeGreaterThan(between(dawn, noon, 0.8).edge);
    expect(between(noon, dawn, 0.2).edge).toBeLessThan(between(noon, dawn, 0.8).edge);
  });

  it.each([
    ["forward", 0, 1, -1],
    ["back", 1, 0, 1],
  ])("%s takes the old wall out one way as the new one comes in behind it", (_, a, b, way) => {
    const from = scene({ wall: a, openings: [hole("old", { x: 0 })] });
    const to = scene({ wall: b, openings: [hole("new", { x: 0 })] });
    const [old, fresh] = between(from, to, 0.5).openings;
    expect(old?.x).toBeCloseTo((way * WALL) / 2);
    expect(fresh?.x).toBeCloseTo((-way * WALL) / 2);
  });
});

describe("words on the wall", () => {
  const from = scene({
    painted: [line("September 2026"), line("In current dollars"), line("3,104", 10)],
  });
  const to = scene({
    painted: [line("September 2026"), line("After inflation"), line("3,104", 20)],
  });

  it("stay where they are when the next state has them in the same place", () => {
    const { staying, leaving, arriving } = sortSurface(from, to, "reshape");
    expect(staying.lines).toEqual([line("September 2026")]);
    expect(leaving.lines).toEqual([line("In current dollars"), line("3,104", 10)]);
    expect(arriving.lines).toEqual([line("After inflation"), line("3,104", 20)]);
  });

  it("can be read throughout when only the lit sentence changes", () => {
    const [first, second] = [line("They guess"), line("They trust", 300)];
    const from = scene({ cut: [first], painted: [second] });
    const to = scene({ cut: [first, second], painted: [] });
    const lit = (text: string, t: number) =>
      between(from, to, t)
        .letters.filter(({ lines }) => lines.some((one) => one.text === text))
        .reduce((most, { level }) => Math.max(most, level), 0);
    for (let t = 0; t <= 1; t += 0.05) {
      expect(lit("They guess", t), `the lit sentence at ${t}`).toBe(1);
      const paint = 1 - between(from, to, t).leaving.gone;
      expect(paint + lit("They trust", t), `the other at ${t}`).toBeGreaterThan(0.8);
    }
  });

  it("all go with their wall when the camera walks", () => {
    const { staying, leaving, arriving } = sortSurface(from, scene({ ...to, wall: 1 }), "walk");
    expect(staying.lines).toEqual([]);
    expect(leaving.lines).toEqual(from.painted);
    expect(arriving.lines).toEqual(to.painted);
  });

  it("leave a recess only where an opening that keeps one is shut", () => {
    const openings = [
      hole("shut", { open: 0, recess: true }),
      hole("open", { x: 400, recess: true }),
      hole("bare", { x: 700, open: 0 }),
    ];
    const { arriving } = sortSurface(undefined, scene({ openings }), "rise");
    expect(arriving.recesses).toEqual([[100, 300, 200, 100]]);
  });

  it("keep a recess still where neither state lights its hole", () => {
    const counties = (lit: readonly number[]) => {
      const spots = [
        [0, 0, 10],
        [20, 5, 12],
        [40, 0, 8],
      ] as const;
      return hole("counties", {
        recess: true,
        cells: { columns: 3, rows: 1, w: 0, h: 0, spots, lit },
      });
    };
    const { staying, leaving, arriving } = sortSurface(
      scene({ openings: [counties([0])] }),
      scene({ openings: [counties([1])] }),
      "reshape",
    );
    expect(staying.recesses).toEqual([[140, 300, 8, 8]]);
    expect(leaving.recesses).toEqual([[120, 305, 12, 12]]);
    expect(arriving.recesses).toEqual([[100, 300, 10, 10]]);
  });
});
