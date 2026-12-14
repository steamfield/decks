import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, onTestFinished, vi } from "vitest";
import { makeSource } from "./deck.test-support";
import { createDeckStore, Deck } from "./index";

/**
 * Opens a presenter window for the fixture deck named `name`, with fake timers; `reload()`
 * closes it and opens it again in the same tab, keeping sessionStorage as a reload does.
 */
function presenterTab(name = "fixture") {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 14, 9, 0));
  const source = makeSource();
  const deck = { ...source, manifest: { ...source.manifest, name } };
  window.history.replaceState(null, "", "/#/presenter/2");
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
    window.sessionStorage.clear();
    vi.useRealTimers();
  });
  return {
    start: () => act(() => current.store.dispatch({ type: "next" })),
    advance: (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms)),
    reload() {
      current.close();
      current = open();
    },
    close: () => current.close(),
  };
}

function elapsed() {
  return screen.getByRole("timer", { name: "Elapsed time" });
}

it("reloading the presenter keeps the elapsed time within a second", async () => {
  const tab = presenterTab();
  tab.start();
  await tab.advance(65_400);
  expect(elapsed()).toHaveTextContent("01:05");
  tab.reload();
  expect(elapsed()).toHaveTextContent("01:05");
  await tab.advance(1000);
  expect(elapsed()).toHaveTextContent("01:06");
});

it("Reset timer clears the saved timer, so a reload starts stopped", async () => {
  const tab = presenterTab();
  tab.start();
  await tab.advance(30_000);
  // Testing Library waits on a zero-delay timer after the click, which must run on its own.
  vi.setTimerTickMode("nextTimerAsync");
  await userEvent.setup().click(screen.getByRole("button", { name: "Reset timer" }));
  vi.setTimerTickMode("manual");
  tab.reload();
  await tab.advance(5000);
  expect(elapsed()).toHaveTextContent("00:00");
});

it("a saved timer belongs to its deck: another deck in the same tab starts stopped", async () => {
  const first = presenterTab("first");
  first.start();
  await first.advance(40_000);
  first.close();
  const second = presenterTab("second");
  await second.advance(2000);
  expect(elapsed()).toHaveTextContent("00:00");
});

it.each([
  ["unreadable", "{started"],
  ["foreign", JSON.stringify({ version: 9, started: 0 })],
])("an %s saved timer is ignored and replaced once the timer starts", async (_kind, raw) => {
  window.sessionStorage.setItem("react-decks:timer:fixture", raw);
  const tab = presenterTab();
  await tab.advance(2000);
  expect(elapsed()).toHaveTextContent("00:00");
  tab.start();
  await tab.advance(12_000);
  tab.reload();
  expect(elapsed()).toHaveTextContent("00:12");
});
