import type { DeckManifest } from "@react-decks/core";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, onTestFinished, vi } from "vitest";
import { makeSource } from "../deck.test-support";
import { createDeckStore, Deck } from "../index";

/**
 * A presenter window on `slide` of the five-slide fixture. `reload()` throws the window away
 * and opens it again on the same URL, keeping the browser's storage.
 */
function presenter(manifest: Partial<DeckManifest> = {}, slide = 2) {
  const source = makeSource();
  const deck = { ...source, manifest: { ...source.manifest, ...manifest } };
  window.history.replaceState(null, "", `/#/presenter/${slide}`);
  function open() {
    const store = createDeckStore(deck.manifest);
    const view = render(<Deck source={deck} store={store} />);
    let isOpen = true;
    function close() {
      if (!isOpen) return;
      isOpen = false;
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
    close: () => current.close(),
    /** Moves on as a speaker does; the first move starts the talk timer. */
    start: () => act(() => current.store.dispatch({ type: "next" })),
    go: (slide: number) => act(() => current.store.dispatch({ type: "go", slide })),
    advance: (seconds: number) => act(async () => vi.advanceTimersByTimeAsync(seconds * 1000)),
    status: () => within(screen.getByRole("contentinfo", { name: "Presentation status" })),
  };
}

/**
 * Ten minutes: slide 1 plans 2, slide 2 plans 1, and slides 3 to 5 share the other 7. The
 * speaker opens on slide 1 and the timer starts on the move to slide 2, so slide 3 is planned
 * one minute in.
 */
function plannedTalk() {
  const slides = makeSource().manifest.slides.map((slide) =>
    slide.no === 1 ? { ...slide, time: 2 } : slide.no === 2 ? { ...slide, time: 1 } : slide,
  );
  vi.useFakeTimers();
  const talk = presenter({ duration: 10, slides }, 1);
  talk.start();
  return talk;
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

it("the countdown takes focus and describes the elapsed time", async () => {
  presenter({ duration: 20 });
  const user = userEvent.setup();
  screen.getByRole("button", { name: "Set talk length" }).focus();
  await user.tab({ shift: true });
  expect(remaining()).toHaveFocus();
  expect(remaining()).toHaveAccessibleDescription("00:00 elapsed");
});

it("a talk length is remembered per deck", async () => {
  const first = presenter({ name: "first", duration: 20 });
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Set talk length" }));
  await user.clear(screen.getByRole("spinbutton", { name: "Minutes" }));
  await user.keyboard("30{Enter}");
  expect(remaining()).toHaveTextContent("30:00 left");
  first.close();
  presenter({ name: "second", duration: 20 });
  expect(remaining()).toHaveTextContent("20:00 left");
});

it("a talk length set in another window or tab applies here", () => {
  presenter({ duration: 20 });
  const key = "react-decks:talk-length:fixture";
  window.localStorage.setItem(key, JSON.stringify({ version: 1, minutes: 35 }));
  act(() => window.dispatchEvent(new StorageEvent("storage", { key })));
  expect(remaining()).toHaveTextContent("35:00 left");
});

it("an on-plan talk reads on pace on slides 2 and 3", async () => {
  const talk = plannedTalk();
  expect(talk.status().getByText("2 / 5")).toBeVisible();
  expect(talk.status().getByText("on pace")).toBeVisible();
  await talk.advance(60);
  talk.go(3);
  expect(talk.status().getByText("on pace")).toBeVisible();
});

it.each([
  [150, "1:30 behind"],
  [0, "1:00 ahead"],
  [80, "on pace"],
])("reaching slide 3 (planned at 1:00) %i seconds in shows %s", async (seconds, pace) => {
  const talk = plannedTalk();
  await talk.advance(seconds);
  talk.go(3);
  expect(talk.status().getByText(pace)).toBeVisible();
});

it("pace holds while the speaker stays on a slide", async () => {
  const talk = plannedTalk();
  await talk.advance(150);
  talk.go(3);
  await talk.advance(120);
  expect(talk.status().getByText("1:30 behind")).toBeVisible();
});

it("pace holds across a reload in the middle of a slide", async () => {
  const talk = plannedTalk();
  await talk.advance(150);
  talk.go(3);
  await talk.advance(60);
  talk.reload();
  expect(talk.status().getByText("3 / 5")).toBeVisible();
  expect(talk.status().getByText("1:30 behind")).toBeVisible();
});

it("slides without a time share the rest of the talk length evenly", async () => {
  const talk = plannedTalk();
  // Slides 3 and 4 take 140 seconds each, so slide 5 is planned at 5:40.
  await talk.advance(340);
  talk.go(5);
  expect(talk.status().getByText("on pace")).toBeVisible();
});
