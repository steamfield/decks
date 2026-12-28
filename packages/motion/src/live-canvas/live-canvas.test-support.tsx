/** A deck whose slides share a canvas, and a scene that writes down what the host asks of it. */
import "./held-clock.test-support";

import { type DeckSource, mountDeck } from "@react-decks/runtime";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { onTestFinished } from "vitest";
import {
  createLiveCanvas,
  type LiveCanvas,
  type LiveCanvasOptions,
  type LiveScene,
  useLiveCanvas,
} from "../index";
import { tickerFrame } from "./held-clock.test-support";

/** Runs the ticker for `ms`, in frames of 20 ms unless told otherwise. */
export async function play(ms: number, frame = 20) {
  for (let left = ms; left > 0; left -= frame) await act(async () => tickerFrame(frame));
}

/** A scene that opens when the test says so. `calls` lists what the host did, a run of draws once. */
export function recordedScene(options: Partial<LiveCanvasOptions<LiveScene>> = {}) {
  const calls: string[] = [];
  const seconds: number[] = [];
  const steps: number[] = [];
  const canvases: HTMLCanvasElement[] = [];
  const opening = Promise.withResolvers<LiveScene>();
  const record = { calls, seconds, steps, canvases, ready: true };
  const scene: LiveScene = {
    start: (seen) => calls.push(`start(${seen})`),
    resize: ({ width, height, ratio }) => calls.push(`resize ${width}x${height} at ${ratio}`),
    draw(at, step) {
      if (calls.at(-1) !== "draw") calls.push("draw");
      seconds.push(at);
      steps.push(step);
      return record.ready;
    },
  };
  const canvas = createLiveCanvas({
    name: "The scene",
    open(element) {
      calls.push(element.isConnected ? "open" : "open outside the page");
      canvases.push(element);
      return opening.promise;
    },
    ...options,
  });
  return Object.assign(record, {
    scene,
    canvas,
    open: () => act(async () => opening.resolve(scene)),
    refuse: (cause: unknown) => act(async () => opening.reject(cause)),
    loseContext: () => act(async () => canvases[0]?.dispatchEvent(new Event("webglcontextlost"))),
  });
}

function SceneSlide({ canvas, no }: { canvas: LiveCanvas<LiveScene>; no: number }) {
  const { state, scene, ref } = useLiveCanvas(canvas);
  return (
    <section aria-label={`Scene ${no}`}>
      <p>{scene ? `${state} with the scene` : state}</p>
      <div ref={ref} />
    </section>
  );
}

/** What slide `no` was told to show. */
export function shownOn(no: number) {
  return screen.getByLabelText(`Scene ${no}`).textContent;
}

/**
 * Mounts a deck in the way a page does, with one slide for each entry: its canvas, or null for a
 * slide without one.
 */
export async function mountSlides(
  canvases: readonly (LiveCanvas<LiveScene> | null)[],
  { url = "/#/1", transition = "cut", strict = false } = {},
) {
  window.history.replaceState(null, "", url);
  const slides = canvases.map((_, index) => ({
    no: index + 1,
    id: `slide-${index + 1}`,
    file: `${index + 1}.mdx`,
    title: `Slide ${index + 1}`,
    clicks: 0,
  }));
  const content = (canvas: LiveCanvas<LiveScene> | null, no: number) => {
    const slide = canvas ? <SceneSlide canvas={canvas} no={no} /> : null;
    return () => (
      <>
        <h1>Slide {no}</h1>
        {strict ? <StrictMode>{slide}</StrictMode> : slide}
      </>
    );
  };
  const source: DeckSource = {
    manifest: {
      // Its own channel, so decks in other test files never drive this one.
      name: `live-canvas-${crypto.randomUUID()}`,
      title: "Live canvas",
      canvas: { width: 1920, height: 1080 },
      transition,
      slides,
    },
    slides: Object.fromEntries(
      canvases.map((canvas, index) => {
        const Slide = content(canvas, index + 1);
        return [`slide-${index + 1}`, async () => ({ default: Slide })];
      }),
    ),
    frontmatter: {},
    components: {},
  };
  const root = document.createElement("div");
  document.body.append(root);
  let unmount = () => {};
  await act(async () => {
    unmount = mountDeck(source, root);
  });
  onTestFinished(() => {
    act(unmount);
    root.remove();
    window.history.replaceState(null, "", "/");
  });
  await screen.findAllByRole("heading");
  const user = userEvent.setup();
  return { user, press: (keys: string) => user.keyboard(keys) };
}

/** What `settled()` is waiting for. */
export function awaited() {
  return window.__deck?.busy();
}

/** Gives every element a size, which jsdom can't work out. The returned size can be changed. */
export function giveElementsSize(width: number, height: number) {
  const size = { width, height };
  fake(HTMLElement.prototype, "clientWidth", () => size.width);
  fake(HTMLElement.prototype, "clientHeight", () => size.height);
  return size;
}

/**
 * Gives the deck a window to scale its 1920 x 1080 slides to, through the observer jsdom lacks.
 * Returns a function that resizes it.
 */
export function giveWindowSize(width: number, height: number) {
  let contentRect = { width, height };
  const observers = new Set<() => void>();
  class WindowObserver {
    private readonly report: () => void;
    constructor(callback: (entries: { contentRect: typeof contentRect }[]) => void) {
      this.report = () => callback([{ contentRect }]);
    }
    observe() {
      observers.add(this.report);
      this.report();
    }
    disconnect() {
      observers.delete(this.report);
    }
  }
  fake(globalThis, "ResizeObserver", () => WindowObserver);
  return (wider: number, taller: number) =>
    act(async () => {
      contentRect = { width: wider, height: taller };
      for (const report of observers) report();
    });
}

/** Hides the window or shows it, the way the browser tells the page. */
export async function setWindowHidden(hidden: boolean) {
  fake(document, "hidden", () => hidden);
  fake(document, "visibilityState", () => (hidden ? "hidden" : "visible"));
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
}

export function fake(target: object, name: string, get: () => unknown) {
  const previous = Object.getOwnPropertyDescriptor(target, name);
  Object.defineProperty(target, name, { configurable: true, get });
  onTestFinished(() => {
    if (previous) Object.defineProperty(target, name, previous);
    else Reflect.deleteProperty(target, name);
  });
}

/** Keeps `console.warn` out of the output and returns what it was given. */
export function recordWarnings() {
  const warnings: unknown[][] = [];
  const { warn } = console;
  console.warn = (...args: unknown[]) => warnings.push(args);
  onTestFinished(() => {
    console.warn = warn;
  });
  return warnings;
}
