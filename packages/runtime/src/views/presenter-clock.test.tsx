import type { DeckManifest } from "@react-decks/core";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, onTestFinished, vi } from "vitest";
import { makeSource } from "../deck.test-support";
import { createDeckStore, Deck } from "../index";

/**
 * A presenter window on slide 2 of the five-slide fixture. `reload()` throws the window away
 * and opens it again on the same URL, keeping the browser's storage.
 */
function presenter(manifest: Partial<DeckManifest> = {}) {
  const source = makeSource();
  const deck = { ...source, manifest: { ...source.manifest, ...manifest } };
  window.history.replaceState(null, "", "/#/presenter/2");
  function open() {
    const store = createDeckStore(deck.manifest);
    const view = render(<Deck source={deck} store={store} />);
    function close() {
      view.unmount();
      store.destroy();
    }
    return { store, close };
  }
  let current = open();
  onTestFinished(() => {
    current.close();
    window.history.replaceState(null, "", "/");
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.useRealTimers();
  });
  return {
    get store() {
      return current.store;
    },
    reload() {
      current.close();
      current = open();
    },
    /** Starts the talk timer the way a speaker does, with the first click. */
    start: () => act(() => current.store.dispatch({ type: "next" })),
    advance: (seconds: number) => act(async () => vi.advanceTimersByTimeAsync(seconds * 1000)),
    status: () => within(screen.getByRole("contentinfo", { name: "Presentation status" })),
  };
}

/** Ten minutes: slide 1 plans 2, slide 2 plans 1, and slides 3 to 5 share the other 7. */
function plannedTalk() {
  const slides = makeSource().manifest.slides.map((slide) =>
    slide.no === 1 ? { ...slide, time: 2 } : slide.no === 2 ? { ...slide, time: 1 } : slide,
  );
  vi.useFakeTimers();
  return presenter({ duration: 10, slides });
}

function remaining() {
  return screen.getByRole("timer", { name: "Time remaining" });
}

it("with a talk length the timer shows the time left before the start and counts down", async () => {
  vi.useFakeTimers();
  const talk = presenter({ duration: 20 });
  await talk.advance(3);
  expect(remaining()).toHaveTextContent("20:00 left");
  talk.start();
  await talk.advance(65);
  expect(remaining()).toHaveTextContent("18:55 left");
  expect(remaining()).toHaveAccessibleDescription("01:05 elapsed");
  expect(screen.queryByRole("timer", { name: "Elapsed time" })).toBeNull();
});

it("without a talk length the timer counts up and no pace shows", async () => {
  vi.useFakeTimers();
  const talk = presenter({
    slides: makeSource().manifest.slides.map((slide) => ({ ...slide, time: 1 })),
  });
  talk.start();
  await talk.advance(65);
  expect(screen.getByRole("timer", { name: "Elapsed time" })).toHaveTextContent("01:05");
  expect(screen.queryByRole("timer", { name: "Time remaining" })).toBeNull();
  expect(talk.status().queryByText(/on pace|behind|ahead/)).toBeNull();
});

it("the timer takes the warning tone at 5:00 left and not before", async () => {
  vi.useFakeTimers();
  const talk = presenter({ duration: 20 });
  talk.start();
  await talk.advance(14 * 60 + 59);
  expect(remaining()).toHaveTextContent("05:01 left");
  expect(remaining()).toHaveAttribute("data-tone", "normal");
  await talk.advance(1);
  expect(remaining()).toHaveTextContent("05:00 left");
  expect(remaining()).toHaveAttribute("data-tone", "warning");
});

it("the timer takes the error tone at 1:00 left and not before", async () => {
  vi.useFakeTimers();
  const talk = presenter({ duration: 20 });
  talk.start();
  await talk.advance(18 * 60 + 59);
  expect(remaining()).toHaveAttribute("data-tone", "warning");
  await talk.advance(1);
  expect(remaining()).toHaveTextContent("01:00 left");
  expect(remaining()).toHaveAttribute("data-tone", "error");
});

it("past zero the timer shows the overtime with a plus sign in the error tone", async () => {
  vi.useFakeTimers();
  const talk = presenter({ duration: 20 });
  talk.start();
  await talk.advance(21 * 60 + 12);
  expect(remaining()).toHaveTextContent(/^\+01:12$/);
  expect(remaining()).toHaveAttribute("data-tone", "error");
  expect(remaining()).toHaveAccessibleDescription("21:12 elapsed");
});

it("Set talk length overrides the config for this deck and survives a reload", async () => {
  const talk = presenter({ duration: 20 });
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Set talk length" }));
  const form = within(screen.getByRole("form", { name: "Talk length" }));
  const minutes = form.getByRole("spinbutton", { name: "Minutes" });
  expect(minutes).toHaveFocus();
  expect(minutes).toHaveValue(20);
  await user.clear(minutes);
  await user.keyboard("30");
  await user.click(form.getByRole("button", { name: "Set" }));
  expect(remaining()).toHaveTextContent("30:00 left");
  expect(screen.queryByRole("form", { name: "Talk length" })).toBeNull();
  talk.reload();
  expect(remaining()).toHaveTextContent("30:00 left");
});

it("clearing the talk length falls back to the config length and forgets the choice", async () => {
  window.localStorage.setItem(
    "react-decks:talk-length:fixture",
    JSON.stringify({ version: 1, minutes: 30 }),
  );
  presenter({ duration: 20 });
  const user = userEvent.setup();
  expect(remaining()).toHaveTextContent("30:00 left");
  await user.click(screen.getByRole("button", { name: "Set talk length" }));
  expect(screen.getByRole("spinbutton", { name: "Minutes" })).toHaveValue(30);
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(remaining()).toHaveTextContent("20:00 left");
  expect(window.localStorage.getItem("react-decks:talk-length:fixture")).toBeNull();
});

it("a talk length set on a deck without one turns the count-up into a countdown", async () => {
  presenter();
  const user = userEvent.setup();
  expect(screen.getByRole("timer", { name: "Elapsed time" })).toHaveTextContent("00:00");
  await user.click(screen.getByRole("button", { name: "Set talk length" }));
  await user.keyboard("15{Enter}");
  expect(remaining()).toHaveTextContent("15:00 left");
  await user.click(screen.getByRole("button", { name: "Set talk length" }));
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(screen.getByRole("timer", { name: "Elapsed time" })).toHaveTextContent("00:00");
});

it("Escape closes the talk length form without changing the length", async () => {
  presenter({ duration: 20 });
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Set talk length" }));
  await user.keyboard("45{Escape}");
  expect(screen.queryByRole("form", { name: "Talk length" })).toBeNull();
  expect(remaining()).toHaveTextContent("20:00 left");
});

it.each([
  [270, "1:30 behind"],
  [120, "1:00 ahead"],
  [200, "on pace"],
])("reaching slide 3 (planned at 3:00) %i seconds in shows %s", async (seconds, pace) => {
  const talk = plannedTalk();
  talk.start();
  await talk.advance(seconds);
  act(() => talk.store.dispatch({ type: "go", slide: 3 }));
  expect(talk.status().getByText(pace)).toBeVisible();
});

it("pace holds while the speaker stays on a slide", async () => {
  const talk = plannedTalk();
  talk.start();
  await talk.advance(270);
  act(() => talk.store.dispatch({ type: "go", slide: 3 }));
  await talk.advance(120);
  expect(talk.status().getByText("1:30 behind")).toBeVisible();
});

it("slides without a time share the rest of the talk length evenly", async () => {
  const talk = plannedTalk();
  talk.start();
  // Slides 3 and 4 take 140 seconds each, so slide 5 is planned at 7:40.
  await talk.advance(460);
  act(() => talk.store.dispatch({ type: "go", slide: 5 }));
  expect(talk.status().getByText("on pace")).toBeVisible();
});
