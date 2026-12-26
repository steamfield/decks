import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ChoicePlayer, DemoPlayer, RangePlayer } from "../data/demo-examples";
import { mountDeckDemos } from "./deck-demos";
import { installIntersectionObserver, installMotionPreference } from "./site.test-support";

const player = (name: string): DemoPlayer => ({
  kind: "range",
  range: { first: 2, last: 2 },
  example: {
    name: "guide-demos",
    title: `${name} demo`,
    href: "/d/guide-demos/",
    slides: 5,
    slideTitles: [],
    startSlide: 2,
    startBeat: 1,
    states: [
      { slide: 2, beat: 0, beats: 1, lead: "", body: "" },
      { slide: 2, beat: 1, beats: 1, lead: "", body: "" },
    ],
    provenance: { kind: "agent", label: "Demo" },
    poster: null,
    loop: null,
    run: null,
    edits: null,
  },
});

/** Server-rendered demo figures as src/lib/markdown.ts writes them. */
function figures(names: string[], make: (name: string) => DemoPlayer = player) {
  document.body.innerHTML = names
    .map(
      (name) =>
        `<figure data-deck-demo><div data-deck-demo-player='${JSON.stringify(make(name))}'><img alt="${name} poster"></div></figure>`,
    )
    .join("");
  return [...document.querySelectorAll<HTMLElement>("[data-deck-demo-player]")];
}

// Boxes against a 768px-tall window: in the viewport, below it but inside the 600px lead, and
// far outside both (happy-dom has no layout).
const BOXES = {
  view: { top: 0, bottom: 300 },
  margin: { top: 1000, bottom: 1300 },
  away: { top: -3000, bottom: -2700 },
};

/** Reports a stage as in the viewport, in the lead margin only, or away, with a matching box. */
function viewer() {
  const intersect = installIntersectionObserver();
  return (element: Element, where: keyof typeof BOXES = "view") => {
    element.getBoundingClientRect = () => BOXES[where] as DOMRect;
    intersect(element, where !== "away");
  };
}

let stop = () => {};
afterEach(() => {
  act(() => stop());
  document.body.innerHTML = "";
});

describe("guide demo players", () => {
  it("replaces a poster with a live player only once it scrolls into view", () => {
    installMotionPreference(true);
    const intersect = viewer();
    const [first, second] = figures(["Stagger", "Draw"]);
    stop = mountDeckDemos();
    expect(screen.getAllByRole("img")).toHaveLength(2);
    act(() => intersect(first as Element));
    expect(screen.getByRole("group", { name: /^Deck player: Stagger demo/ })).toBeInTheDocument();
    expect(within(second as HTMLElement).getByRole("img", { name: "Draw poster" })).toBeVisible();
  });

  it("keeps at most three live, sending the earliest that scrolled away back to its poster", () => {
    installMotionPreference(true);
    const intersect = viewer();
    const stages = figures(["One", "Two", "Three", "Four"]);
    stop = mountDeckDemos();
    for (const stage of stages.slice(0, 3)) act(() => intersect(stage));
    act(() => intersect(stages[0] as Element, "away"));
    act(() => intersect(stages[1] as Element, "away"));
    act(() => intersect(stages[3] as Element));
    expect(
      screen
        .getAllByRole("group", { name: /^Deck player:/ })
        .map((g) => g.getAttribute("aria-label")),
    ).toEqual([
      expect.stringMatching(/Two demo/),
      expect.stringMatching(/Three demo/),
      expect.stringMatching(/Four demo/),
    ]);
    expect(screen.getByRole("img", { name: "One poster" })).toBeInTheDocument();
  });

  it("holds a fourth demo on its poster while three live ones are on screen, then mounts it", () => {
    installMotionPreference(true);
    const intersect = viewer();
    const stages = figures(["One", "Two", "Three", "Four"]);
    stop = mountDeckDemos();
    for (const stage of stages) act(() => intersect(stage));
    expect(screen.getAllByRole("group", { name: /^Deck player:/ })).toHaveLength(3);
    expect(screen.getByRole("img", { name: "Four poster" })).toBeInTheDocument();
    act(() => intersect(stages[0] as Element, "away"));
    expect(screen.getByRole("group", { name: /^Deck player: Four demo/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "One poster" })).toBeInTheDocument();
  });

  it("lets a demo in the viewport replace one that sits only in the lead margin", () => {
    installMotionPreference(true);
    const intersect = viewer();
    const stages = figures(["One", "Two", "Three", "Four"]);
    stop = mountDeckDemos();
    for (const stage of stages.slice(0, 3)) act(() => intersect(stage, "margin"));
    expect(screen.getAllByRole("group", { name: /^Deck player:/ })).toHaveLength(3);
    act(() => intersect(stages[3] as Element));
    expect(
      screen
        .getAllByRole("group", { name: /^Deck player:/ })
        .map((g) => g.getAttribute("aria-label")),
    ).toEqual([
      expect.stringMatching(/Two demo/),
      expect.stringMatching(/Three demo/),
      expect.stringMatching(/Four demo/),
    ]);
    expect(screen.getByRole("img", { name: "One poster" })).toBeInTheDocument();
  });

  it("holds a demo that is only in the lead margin while three live ones are in the viewport", () => {
    installMotionPreference(true);
    const intersect = viewer();
    const stages = figures(["One", "Two", "Three", "Four"]);
    stop = mountDeckDemos();
    for (const stage of stages.slice(0, 3)) act(() => intersect(stage));
    act(() => intersect(stages[3] as Element, "margin"));
    expect(screen.getByRole("img", { name: "Four poster" })).toBeInTheDocument();
    expect(screen.getAllByRole("group", { name: /^Deck player:/ })).toHaveLength(3);
  });

  it("autoplays a framed demo but leaves a reel paused for Play", () => {
    installMotionPreference(false);
    const intersect = viewer();
    const reel = (name: string): DemoPlayer => ({
      kind: "reel",
      example: (player(name) as RangePlayer).example,
    });
    const [framed] = figures(["Framed"]);
    stop = mountDeckDemos();
    act(() => intersect(framed as Element));
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    act(() => stop());
    figures(["Reel"], reel);
    stop = mountDeckDemos();
    act(() => intersect(document.querySelector("[data-deck-demo-player]") as Element));
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
  });
});

describe("a choice of guide demos", () => {
  /** An option of the choice: slides of the shared deck with its own title and poster. */
  const option = (label: string, slide: number): ChoicePlayer["options"][number] => {
    const base = player(label) as RangePlayer;
    return {
      label,
      player: {
        ...base,
        range: { first: slide, last: slide },
        example: {
          ...base.example,
          startSlide: slide,
          states: base.example.states.map((state) => ({ ...state, slide })),
          poster: { base: `/posters/${label}`, width: 1920, height: 1080 },
        },
      },
    };
  };
  const choice: ChoicePlayer = {
    kind: "choice",
    legend: "transition",
    options: [option("push", 2), option("cube", 4)],
  };

  /** A choice figure as src/lib/demo-figure.ts writes it, with plain demos after it. */
  function choiceFigure(others: string[] = []) {
    figures(others);
    document.body.insertAdjacentHTML(
      "afterbegin",
      `<figure data-deck-demo="choice"><fieldset><legend>transition</legend>
        <label><input type="radio" name="o" checked>push</label>
        <label><input type="radio" name="o">cube</label></fieldset>
        <div data-deck-demo-player='${JSON.stringify(choice)}'><picture><source type="image/avif" srcset="/posters/push-640.avif 640w"><source type="image/webp" srcset="/posters/push-640.webp 640w"><img src="/posters/push-1280.webp" alt="push demo"></picture></div>
        <div data-demo-option="push" data-demo-href="/d/guide-demos/#/2" data-selected=""></div>
        <div data-demo-option="cube" data-demo-href="/d/guide-demos/#/4"></div>
        <figcaption><a href="/d/guide-demos/#/2">open this slide in a new tab</a></figcaption></figure>`,
    );
    return [...document.querySelectorAll<HTMLElement>("[data-deck-demo-player]")];
  }
  const pick = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));

  it("plays the first option, and the same live deck plays the one the reader picks", () => {
    installMotionPreference(true);
    const intersect = viewer();
    const [stage] = choiceFigure();
    stop = mountDeckDemos();
    act(() => intersect(stage as Element));
    expect(screen.getByRole("group", { name: /^Deck player: push demo/ })).toBeInTheDocument();
    const frame = document.querySelector("iframe");
    act(() => {
      pick("cube");
    });
    expect(screen.getByRole("group", { name: /^Deck player: cube demo/ })).toBeInTheDocument();
    expect(document.querySelector("iframe")).toBe(frame);
  });

  it("shows the picked option's poster before the deck has mounted, then plays it", () => {
    installMotionPreference(true);
    const intersect = viewer();
    const [stage] = choiceFigure();
    stop = mountDeckDemos();
    act(() => {
      pick("cube");
    });
    const poster = screen.getByRole("img", { name: "cube demo" });
    expect(poster).toHaveAttribute("src", "/posters/cube-1280.webp");
    for (const source of document.querySelectorAll("[data-deck-demo-player] source"))
      expect(source.getAttribute("srcset")).toMatch(/^\/posters\/cube-640\./);
    act(() => intersect(stage as Element));
    expect(screen.getByRole("group", { name: /^Deck player: cube demo/ })).toBeInTheDocument();
  });

  it("comes back on the picked option after other demos sent it back to its poster", () => {
    installMotionPreference(true);
    const intersect = viewer();
    const [stage, ...others] = choiceFigure(["One", "Two", "Three"]);
    stop = mountDeckDemos();
    act(() => intersect(stage as Element));
    act(() => {
      pick("cube");
    });
    act(() => intersect(stage as Element, "away"));
    for (const other of others) act(() => intersect(other));
    expect(screen.getByRole("img", { name: "cube demo" })).toHaveAttribute(
      "src",
      "/posters/cube-1280.webp",
    );
    act(() => intersect(others[0] as Element, "away"));
    act(() => intersect(stage as Element));
    expect(screen.getByRole("group", { name: /^Deck player: cube demo/ })).toBeInTheDocument();
  });
});

describe("step-linked code", () => {
  /** A demo whose first line runs on its first click, as src/lib/demo-figure.ts writes it. */
  function linkedFigure() {
    const [stage] = figures(["Step"]);
    stage?.insertAdjacentHTML(
      "afterend",
      `<pre><code><span class="line" data-steps="1">first</span><span class="line">second</span></code></pre>`,
    );
    return stage as HTMLElement;
  }
  const running = () =>
    Array.from(document.querySelectorAll("[data-running]"), (line) => line.textContent);

  /** Reports a step as the deck in the mounted frame. */
  function report(beat: number, settled = true) {
    const frame = document.querySelector("iframe") as HTMLIFrameElement;
    const source = { postMessage() {} } as unknown as Window;
    Object.defineProperty(frame, "contentWindow", { value: source, configurable: true });
    const position = { slide: 2, slides: 5, beat, beats: 1, lead: "", body: "", direction: null };
    const data = { type: "decks:state", ...position, settled };
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", { data, origin: window.location.origin, source }),
      );
    });
  }

  it("marks the lines of the step the live deck is on, as soon as the step starts", () => {
    installMotionPreference(true);
    const intersect = viewer();
    const stage = linkedFigure();
    stop = mountDeckDemos();
    act(() => intersect(stage));
    expect(running()).toEqual([]);
    report(1);
    expect(running()).toEqual(["first"]);
    report(0);
    expect(running()).toEqual([]);
    report(1, false);
    expect(running()).toEqual(["first"]);
  });

  it("marks nothing once the demo is back on its poster", () => {
    installMotionPreference(true);
    const intersect = viewer();
    const stage = linkedFigure();
    stop = mountDeckDemos();
    act(() => intersect(stage));
    report(1);
    act(() => stop());
    expect(running()).toEqual([]);
  });
});
