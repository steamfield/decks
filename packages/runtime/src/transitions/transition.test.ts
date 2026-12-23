import { createMemoryHub, createSyncSession, type Transport } from "@react-decks/core";
import { expect, it, onTestFinished, vi } from "vitest";
import { makeSource } from "../deck.test-support";
import { createSlideModules, type SlideLoader } from "../source";
import type { DeckState } from "../store/store";
import { createDeckStore } from "../store/store";
import { createPresenter, transitionInFlight, transitionName } from "./transition";

const state = (slide: number, click = 0): DeckState => ({
  syncStamp: { seq: 0, started: 0, origin: "test" },
  nav: { slide, click },
  view: "play",
  embedded: false,
  bridge: false,
});

it.each([
  [1, 2, "push"],
  [2, 1, "push"],
  [2, 3, "zoom"],
  [3, 2, "zoom"],
  [1, 4, "zoom"],
  [4, 1, "zoom"],
])("the boundary from %i to %i uses %s", (from, to, name) => {
  const source = makeSource();
  const manifest = {
    ...source.manifest,
    transition: "zoom",
    slides: source.manifest.slides.map((slide) => ({
      ...slide,
      ...(slide.no === 1 ? { transition: "push" } : {}),
    })),
  };
  expect(transitionName(manifest, state(from), state(to))).toBe(name);
});

it("a boundary and a jump without overrides default to fade", () => {
  const { manifest } = makeSource();
  expect(transitionName(manifest, state(1), state(2))).toBe("fade");
  expect(transitionName(manifest, state(4), state(1))).toBe("fade");
});

it("only a changed click with morphSteps uses step", () => {
  const { manifest } = makeSource();
  const morph = {
    ...manifest,
    slides: manifest.slides.map((slide) => ({ ...slide, morphSteps: true })),
  };
  expect(transitionName(manifest, state(2), state(2, 1))).toBeUndefined();
  expect(transitionName(morph, state(2), state(2, 1))).toBe("step");
  expect(transitionName(morph, state(2, 1), state(2))).toBe("step");
  expect(transitionName(morph, state(2), state(2))).toBeUndefined();
});

function delayedSlides(transport?: Transport) {
  const base = makeSource();
  const third = Promise.withResolvers<Awaited<ReturnType<SlideLoader>>>();
  const fourth = Promise.withResolvers<Awaited<ReturnType<SlideLoader>>>();
  const source = {
    ...base,
    slides: { ...base.slides, "slide-3": () => third.promise, "slide-4": () => fourth.promise },
  };
  window.history.replaceState(null, "", "/#/1");
  const store = createDeckStore(source.manifest, { transport, present: createPresenter(source) });
  onTestFinished(() => {
    store.destroy();
    window.history.replaceState(null, "", "/");
  });
  const release = async (no: 3 | 4) => {
    const pending = createSlideModules(source).get(`slide-${no}`)?.load();
    (no === 3 ? third : fourth).resolve({ default: () => null });
    await pending;
  };
  store.dispatch({ type: "go", slide: 3, click: 0 });
  return { store, release };
}

it("Only the latest unresolved move can replace the outgoing slide", async () => {
  const { store, release } = delayedSlides();
  store.dispatch({ type: "go", slide: 4, click: 1 });
  await release(3);
  expect(store.getState().nav.slide).toBe(1);
  expect(transitionInFlight()).toBe(true);
  await release(4);
  expect(store.getState().nav).toEqual({ slide: 4, click: 1 });
});

it("Leaving play presents the held position immediately", async () => {
  const { store, release } = delayedSlides();
  expect(store.getState().nav.slide).toBe(1);
  store.setView("overview");
  expect(store.getState()).toMatchObject({ view: "overview", nav: { slide: 3 } });
  expect(transitionInFlight()).toBe(false);
  await release(3);
  expect(store.getState().view).toBe("overview");
});

it("Destroy drops a held presentation before its import finishes", async () => {
  const { store, release } = delayedSlides();
  store.destroy();
  await release(3);
  expect(store.getState().nav.slide).toBe(1);
  expect(transitionInFlight()).toBe(false);
});

it("A peer can move and resize the audience while the new position waits", async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const hub = createMemoryHub();
  const { store, release } = delayedSlides(hub.connect());
  const nav = { slide: 4, click: 1 };
  const peer = createSyncSession({
    id: "peer",
    startedAt: 0,
    transport: hub.connect(),
    current: () => ({ nav }),
    onRemote: () => {},
  });
  onTestFinished(() => peer.close());
  await vi.advanceTimersByTimeAsync(10);
  peer.publish({ nav, aspect: 2, screen: "white" });
  await vi.advanceTimersByTimeAsync(10);
  expect(store.getState()).toMatchObject({ nav: { slide: 1 }, audienceAspect: 2, screen: "white" });
  peer.publish({ nav, aspect: 1.5 });
  await vi.advanceTimersByTimeAsync(10);
  expect(store.getState()).toMatchObject({
    nav: { slide: 1 },
    audienceAspect: 1.5,
    screen: undefined,
  });
  await release(4);
  expect(store.getState().nav).toEqual(nav);
});
