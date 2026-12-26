import { act, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DeckPlayer } from "../components/landing/DeckPlayer";
import type { ChoicePlayer, RangePlayer } from "../data/demo-examples";
import type { Command } from "../lib/player/protocol";
import { mountDeckDemos } from "./deck-demos";
import { installIntersectionObserver, installMotionPreference } from "./site.test-support";

/** Two slides of a deck, resting on the second, as src/data/demo-examples.ts builds them. */
const option = (title: string, first: number, name = "guide-demos"): RangePlayer => ({
  kind: "range",
  range: { first, last: first + 1 },
  example: {
    name,
    title: `${title} demo`,
    href: `/d/${name}/`,
    slides: 6,
    slideTitles: [],
    startSlide: first + 1,
    startBeat: 0,
    states: [first, first + 1].map((slide) => ({ slide, beat: 0, beats: 0, lead: "", body: "" })),
    provenance: { kind: "agent", label: "Demo" },
    poster: { base: `/posters/${title}`, width: 1920, height: 1080 },
    loop: null,
    run: null,
    edits: null,
  },
});
const push = option("push", 2);
const cube = option("cube", 4);

const playerFor = ({ example, range }: RangePlayer) =>
  createElement(DeckPlayer, { examples: [example], range });
const iframe = () => document.querySelector("iframe") as HTMLIFrameElement;

/** Answers as the deck in the current frame, and records the commands the page sends it. */
function answeringDeck() {
  const sent: Command[] = [];
  const source = { postMessage: (message: Command) => sent.push(message) } as unknown as Window;
  Object.defineProperty(iframe(), "contentWindow", { value: source, configurable: true });
  const settle = (slide: number, requestId = sent.at(-1)?.requestId) => {
    const position = { slide, slides: 6, beat: 0, beats: 0, lead: "", body: "", settled: true };
    const data = { type: "decks:state", ...position, requestId };
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", { data, origin: window.location.origin, source }),
      );
    });
  };
  return { sent, settle };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  installMotionPreference(false);
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

it("rests on the picked option's last step when the player is scrolled off screen", () => {
  const { rerender } = render(playerFor(push));
  const deck = answeringDeck();
  deck.settle(3);
  screen.getByRole("group", { name: /^Deck player/ }).getBoundingClientRect = () =>
    ({ top: -900, bottom: -400 }) as DOMRect;
  rerender(playerFor(cube));
  expect(deck.sent).toEqual([expect.objectContaining({ cmd: "show", slide: 5, beat: 0 })]);
  deck.settle(5);
  act(() => vi.advanceTimersByTime(9000));
  expect(deck.sent).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Replay" })).toBeInTheDocument();
});

it("leaves the frame's URL alone when an option is picked while the deck boots", () => {
  const { rerender } = render(playerFor(push));
  const frame = iframe();
  const src = frame.getAttribute("src");
  rerender(playerFor(cube));
  expect(iframe()).toBe(frame);
  expect(frame.getAttribute("src")).toBe(src);
  expect(screen.getByText("Slide 1 of 2 · Step 1 of 1")).toBeInTheDocument();
});

it("ignores the previous option's late report after a second pick", () => {
  const { rerender } = render(playerFor(push));
  const deck = answeringDeck();
  deck.settle(3);
  rerender(playerFor(cube));
  const late = deck.sent.at(-1)?.requestId;
  rerender(playerFor(push));
  deck.settle(4, late);
  expect(deck.sent).toHaveLength(2);
  expect(screen.getByText("Slide 1 of 2 · Step 1 of 1")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Open deck/ })).toHaveAttribute(
    "href",
    "/d/guide-demos/#/2",
  );
});

it("does nothing when it renders again with the same example and slides", () => {
  const { rerender } = render(playerFor(push));
  const deck = answeringDeck();
  const frame = iframe();
  deck.settle(3);
  rerender(playerFor({ ...push, range: { ...push.range } }));
  expect(iframe()).toBe(frame);
  expect(deck.sent).toEqual([]);
  expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
});

it("opens a new frame when the slides belong to another deck", () => {
  const { rerender } = render(playerFor(push));
  const frame = iframe();
  rerender(playerFor(option("other", 4, "other-deck")));
  expect(iframe()).not.toBe(frame);
  expect(iframe()).toHaveAttribute("src", "/d/other-deck/index.html?decks-bridge=1#/5");
});

it("stops following the radios once the page's demos are stopped", () => {
  installIntersectionObserver();
  const choice: ChoicePlayer = {
    kind: "choice",
    legend: "transition",
    options: [
      { label: "push", player: push },
      { label: "cube", player: cube },
    ],
  };
  document.body.innerHTML = `<figure data-deck-demo="choice">
    <label><input type="radio" name="o" checked>push</label>
    <label><input type="radio" name="o">cube</label>
    <div data-deck-demo-player='${JSON.stringify(choice)}'><img alt="push demo"></div>
    <div data-demo-option="push" data-demo-href="/d/guide-demos/#/3" data-selected=""></div>
    <div data-demo-option="cube" data-demo-href="/d/guide-demos/#/5"></div>
    <figcaption><a href="/d/guide-demos/#/3">open this slide in a new tab</a></figcaption></figure>`;
  const pick = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
  const stop = mountDeckDemos();
  pick("cube");
  expect(screen.getByRole("img", { name: "cube demo" })).toBeInTheDocument();
  stop();
  pick("push");
  expect(screen.getByRole("img", { name: "cube demo" })).toBeInTheDocument();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/d/guide-demos/#/5");
});
