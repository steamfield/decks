// @vitest-environment jsdom
import { gsap } from "@steamfield/decks/motion";
import { beforeEach, describe, expect, it } from "vitest";
import { LIGHTS } from "./light";
import { createMoves, type Moves } from "./moves";
import type { Scene } from "./scene";

// Only step() moves gsap's clock, so a state mid-move doesn't depend on the machine.
gsap.ticker.remove(gsap.updateRoot);
let clock = gsap.globalTimeline.time();
function step(seconds: number) {
  for (let left = seconds; left > 1e-9; left -= 0.05) {
    clock += Math.min(left, 0.05);
    gsap.updateRoot(clock);
  }
}

/** A state whose words name it. All of them are on one wall, so every move takes 1.5 s. */
const scene = (name: string, x = 0): Scene => ({
  wall: 0,
  sunrise: false,
  light: LIGHTS.noon,
  openings: [],
  cut: [],
  solid: [],
  painted: [{ text: name, x, y: 0, font: "", spacing: 0, color: "" }],
});
const nameOf = (one: Scene | undefined) => one?.painted[0]?.text ?? "nothing";

let moves: Moves;
/** Every state that came to rest, and every move that began, in order. */
let seen: string[];
const show = (name: string) => moves.show(name, scene(name));

beforeEach(() => {
  seen = [];
  moves = createMoves({
    holes: () => {},
    surface: (from, to, kind) =>
      seen.push(
        from ? `${nameOf(from)} to ${nameOf(to)}` : kind === "rise" ? nameOf(to) : "unknown",
      ),
  });
  show("one");
  step(2);
  seen = [];
});

describe("a key pressed during a move", () => {
  it("that goes back turns the move round", () => {
    show("two");
    step(0.5);
    show("one");
    step(0.6);
    expect(seen).toEqual(["one to two", "one"]);
  });

  it("that goes back at once still comes to rest", () => {
    show("two");
    show("one");
    step(0.1);
    show("three");
    step(2);
    expect(seen).toEqual(["one to two", "one", "one to three", "three"]);
  });

  it("that goes somewhere else finishes the move quickly and then goes there", () => {
    show("two");
    step(0.2);
    show("three");
    step(0.2);
    expect(seen).toEqual(["one to two", "two", "two to three"]);
    step(1.5);
    expect(seen.at(-1)).toBe("three");
  });

  it("after a turn finishes the way the move is now going", () => {
    show("two");
    step(0.7);
    show("one");
    step(0.1);
    show("zero");
    step(0.2);
    expect(seen).toEqual(["one to two", "one", "one to zero"]);
  });

  it("replaces a state still waiting its turn", () => {
    show("two");
    step(0.2);
    show("three");
    show("four");
    step(2);
    expect(seen).toEqual(["one to two", "two", "two to four", "four"]);
  });
});

describe("landing, when the room takes over from a still", () => {
  it("goes straight to the state waiting its turn", () => {
    show("two");
    step(0.2);
    show("three");
    moves.land();
    step(2);
    expect(seen).toEqual(["one to two", "three"]);
  });

  it("ends a move that was turned back where it was going", () => {
    show("two");
    step(0.5);
    show("one");
    moves.land();
    step(2);
    expect(seen).toEqual(["one to two", "one"]);
  });
});

describe("a state measured again", () => {
  it("is shown at once, in place of the move to it", () => {
    show("two");
    step(0.5);
    moves.restate("two", scene("two, wider"));
    expect(seen).toEqual(["one to two", "two, wider"]);
    step(2);
    expect(seen).toHaveLength(2);
  });

  it("is what its own turn shows when it is still waiting", () => {
    show("two");
    step(0.2);
    show("three");
    moves.restate("three", scene("three, wider"));
    step(2);
    expect(seen).toEqual(["one to two", "two", "two to three, wider", "three, wider"]);
  });
});

describe("a grid of holes", () => {
  const bar = (lit: "all" | readonly number[]): Scene => ({
    ...scene("a bar"),
    openings: [
      {
        id: "bar",
        x: 0,
        y: 0,
        w: 300,
        h: 100,
        open: 1,
        tint: [1, 1, 1],
        recess: false,
        cells: { columns: 30, rows: 1, w: 8, h: 100, lit },
      },
    ],
  });

  /** Seconds from the first hole starting to open until all of them are open. */
  function secondsToFill(from: Scene, to: Scene) {
    moves.show("before", from);
    step(5);
    moves.show("after", to);
    let filling = 0;
    for (let left = 5; left > 0; left -= 0.01) {
      step(0.01);
      const [now] = moves.pose()?.openings ?? [];
      const open = Array.from({ length: 30 }, (_, k) => now?.cell?.(k).open ?? 0);
      if (open.every((one) => one === 1)) return filling;
      if (open.some((one) => one > 0)) filling += 0.01;
    }
    throw new Error("The grid never filled.");
  }

  it("fills as slowly on a wall that had none as when it was there already", () => {
    expect(secondsToFill(bar([]), bar("all"))).toBeCloseTo(1.5, 1);
    expect(secondsToFill(scene("a title"), bar("all"))).toBeCloseTo(1.5, 1);
  });
});

describe("the first state", () => {
  const quiet = { holes: () => {}, surface: () => {} };

  it("comes up out of the dark", () => {
    const fresh = createMoves(quiet);
    fresh.show("one", scene("one"));
    expect(fresh.pose()?.light.sunlight).toBe(0);
  });

  it("is in full light at once when the audience has been looking at its still", () => {
    const late = createMoves(quiet);
    late.show("one", scene("one"));
    late.land();
    expect(late.pose()?.light).toEqual(LIGHTS.noon);
  });
});
