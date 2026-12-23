/** Reentrant moves from deck code on the presentation clock. */
import { act, render, screen } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { expect, it, onTestFinished, vi } from "vitest";
import { deliver, install, makeSource } from "../../deck.test-support";
import { createDeckStore, Deck, Toc, useDeck, useSlide } from "../../index";
import { createSlideModules } from "../../source";
import { createPresenter, forceNextDirection } from "../transition";
import { defineTransition } from "./registry";

function Redirect() {
  const { go } = useDeck();
  const { isActive } = useSlide();
  useLayoutEffect(() => {
    if (isActive) go(4);
  }, [go, isActive]);
  return <h1>Redirect</h1>;
}

async function setup(mode = "") {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  window.history.replaceState(null, "", "/#/1");
  const base = makeSource();
  const source = {
    ...base,
    manifest: { ...base.manifest, transition: "test" },
    slides: {
      ...base.slides,
      "slide-1": async () => ({ default: mode === "effect" ? Redirect : Toc }),
    },
  };
  await Promise.all([...createSlideModules(source).values()].map((m) => m.load()));
  const store = createDeckStore(source.manifest, { present: createPresenter(source) });
  const go = (slide: number) => store.dispatch({ type: "go", slide });
  const changes: string[] = [];
  const disposed: number[] = [];
  const remove = defineTransition("test", ({ to, direction }) => {
    const slide = Number(to.root.dataset.deckSlide);
    changes.push(`${slide} ${direction}`);
    if (slide === 2 && mode === "build") go(3);
    if (slide === 2 && mode === "reverse") go(1);
    if (slide === 2 && mode === "stop") window.dispatchEvent(new Event("resize"));
    return {
      durationMs: 800,
      seek(ms) {
        if (slide === 2 && mode === "seek" && ms === 400) go(3);
      },
      dispose() {
        disposed.push(slide);
        if (slide === 2 && mode === "dispose") go(3);
      },
    };
  });
  onTestFinished(() => {
    store.destroy();
    remove();
    window.history.replaceState(null, "", "/");
  });
  render(<Deck source={source} store={store} />);
  return { store, go: (slide: number) => act(() => go(slide)), changes, disposed };
}
for (const [mode, at] of [
  ["build", 160],
  ["seek", 560],
  ["dispose", 800],
] as const)
  it(`navigation in ${mode} leaves the next track running on its own clock`, async () => {
    const { go, changes, disposed } = await setup(mode);
    go(2);
    if (mode === "seek") {
      await deliver(400);
      expect(disposed).toEqual([]);
    }
    await deliver(mode === "seek" ? 160 : at);
    expect(changes).toEqual(["2 forward", "3 forward"]);
    expect(document.documentElement).toHaveAttribute("data-deck-live");
    expect(screen.getByRole("heading", { name: "Title 3" })).toBeVisible();
    await deliver(800);
    expect(disposed).toEqual([2, 3]);
  });
it("a reversal requested in build returns to the origin on the first tick", async () => {
  const { go, disposed } = await setup("reverse");
  go(2);
  await deliver(16);
  expect(disposed).toEqual([2]);
  expect(screen.getByRole("list")).toBeVisible();
});
it("a layout effect jump cuts when React cannot commit the destination yet", async () => {
  const errors: unknown[] = [];
  install(globalThis, "reportError", (error: unknown) => errors.push(error));
  const { changes } = await setup("effect");
  expect(screen.getByRole("heading", { name: "Title 4" })).toBeVisible();
  expect(errors).toEqual([]);
  expect(changes).toEqual([]);
});
it("a blank screen preserves the forced direction of a queued jump", async () => {
  const { go, store, changes } = await setup();
  go(2);
  forceNextDirection("backward");
  go(5);
  act(() => store.setScreen("black"));
  await deliver(160);
  expect(changes).toEqual(["2 forward", "5 backward"]);
});
it("the departing contents list still marks its own page", async () => {
  const { go } = await setup();
  go(2);
  expect(screen.getAllByRole("listitem", { hidden: true })[0]).toHaveAttribute(
    "aria-current",
    "page",
  );
});
it("destroy releases the track and its settle probe", async () => {
  const { store, go, disposed } = await setup();
  go(2);
  act(() => store.destroy());
  expect(disposed).toEqual([2]);
  await deliver(800);
  expect(disposed).toEqual([2]);
  expect(document.documentElement).not.toHaveAttribute("data-deck-live");
});
it("a change ended by its own build releases the track it returns", async () => {
  const { go, changes, disposed } = await setup("stop");
  go(2);
  expect(changes).toEqual(["2 forward"]);
  expect(disposed).toEqual([2]);
  expect(document.documentElement).not.toHaveAttribute("data-deck-live");
  expect(screen.getByRole("heading", { name: "Title 2" })).toBeVisible();
});
it("a hidden page ends its track and presents subsequent moves immediately", async () => {
  const { go, changes, disposed } = await setup();
  go(2);
  install(document, "hidden", true);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(disposed).toEqual([2]);
  go(4);
  expect(changes).toEqual(["2 forward"]);
  expect(screen.getByRole("heading", { name: "Title 4" })).toBeVisible();
});
it("a style registered by its script name is put back after the change", async () => {
  const { go } = await setup();
  const seen: string[] = [];
  onTestFinished(
    defineTransition("test", ({ to, restore }) => {
      const { style } = to.root;
      restore(to.root, ["zIndex"]);
      style.zIndex = "3";
      return { durationMs: 800, seek: () => {}, dispose: () => seen.push(style.zIndex) };
    }),
  );
  go(2);
  await deliver(800);
  expect(seen).toEqual(["3"]);
  const slide = screen.getByRole("heading", { name: "Title 2" }).closest("[data-deck-slide]");
  expect(slide?.getAttribute("style") ?? "").not.toContain("z-index");
});
