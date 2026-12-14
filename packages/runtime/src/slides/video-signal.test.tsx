import { createMemoryHub, type DeckSignal, type SyncMessage } from "@react-decks/core";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { deliver, makeSource } from "../deck.test-support";
import { createDeckStore, Deck } from "../index";

beforeEach(() => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
});

/**
 * A presenter at `hash` beside an audience peer on the same hub. `audience.report` sends a
 * video-state signal as the audience window would; `signals` records every signal the
 * presenter sends, and `sent` every message, in order.
 */
async function presenterWithAudience(hash = "#/presenter/2") {
  window.history.replaceState(null, "", `/${hash}`);
  const source = makeSource();
  const hub = createMemoryHub();
  const audience = hub.connect();
  const sent: SyncMessage[] = [];
  audience.subscribe((message) => sent.push(message));
  const store = createDeckStore(source.manifest, { transport: hub.connect() });
  const rendered = render(<Deck source={source} store={store} />);
  onTestFinished(() => {
    rendered.unmount();
    store.destroy();
    audience.close();
    window.history.replaceState(null, "", "/");
  });
  await deliver();
  const status = screen.getByRole("contentinfo", { name: "Presentation status" });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTimeAsync });
  // user-event waits on timers between its steps; let them run, then hold the clock again.
  const interact = async (action: () => Promise<void>) => {
    vi.setTimerTickMode("nextTimerAsync");
    await action();
    vi.setTimerTickMode("manual");
  };
  return {
    store,
    status,
    sent,
    click: (name: string) =>
      interact(() => user.click(within(status).getByRole("button", { name }))),
    press: (key: string) => interact(() => user.keyboard(key)),
    signals: () => sent.flatMap((message) => (message.type === "signal" ? [message.signal] : [])),
    async report(state: Partial<Extract<DeckSignal, { kind: "video-state" }>> = {}) {
      const signal: DeckSignal = {
        kind: "video-state",
        slide: 2,
        playing: true,
        time: 2.4,
        duration: 6,
        muted: false,
        ...state,
      };
      audience.post({ type: "signal", from: "audience", signal });
      await deliver();
    },
  };
}

it("shows the audience video's progress and a Pause button while it plays", async () => {
  const { status, report } = await presenterWithAudience();
  await report();
  expect(within(status).getByText("0:02 / 0:06")).toBeVisible();
  expect(within(status).getByRole("button", { name: "Pause" })).toBeVisible();
});

it("offers Play while the audience video is paused", async () => {
  const { status, report } = await presenterWithAudience();
  await report({ playing: false, time: 65.9, duration: 90 });
  expect(within(status).getByText("1:05 / 1:30")).toBeVisible();
  expect(within(status).getByRole("button", { name: "Play" })).toBeVisible();
});

it("asks the audience to report its video as soon as the presenter opens", async () => {
  const { signals } = await presenterWithAudience();
  expect(signals()).toEqual([{ kind: "video-query" }]);
});

it("shows no video control before the audience reports one", async () => {
  const { status } = await presenterWithAudience();
  expect(within(status).queryByRole("button", { name: /^(Play|Pause)$/ })).toBeNull();
});

it("ignores a report for another slide", async () => {
  const { status, report } = await presenterWithAudience();
  await report({ slide: 3 });
  expect(within(status).queryByRole("button", { name: /^(Play|Pause)$/ })).toBeNull();
  expect(within(status).queryByText("0:02 / 0:06")).toBeNull();
});

it("hides the control when the presenter moves to another slide", async () => {
  const { store, status, report } = await presenterWithAudience();
  await report();
  expect(within(status).getByRole("button", { name: "Pause" })).toBeVisible();
  act(() => store.dispatch({ type: "nextSlide" }));
  expect(within(status).queryByRole("button", { name: "Pause" })).toBeNull();
  act(() => store.dispatch({ type: "prevSlide" }));
  expect(within(status).queryByRole("button", { name: "Pause" })).toBeNull();
});

it("the button asks the audience window to toggle its video", async () => {
  const { click, report, signals } = await presenterWithAudience();
  await report();
  await click("Pause");
  await deliver();
  expect(signals()).toEqual([{ kind: "video-query" }, { kind: "video-toggle" }]);
});

it("k asks the audience window to toggle its video", async () => {
  const { press, report, signals } = await presenterWithAudience();
  await report();
  await press("k");
  await deliver();
  expect(signals()).toEqual([{ kind: "video-query" }, { kind: "video-toggle" }]);
});

it("k sends nothing while no video is known for the slide", async () => {
  const { store, press, sent, signals } = await presenterWithAudience();
  await press("k");
  // A navigation afterwards is a sentinel: everything k sent would arrive before it.
  act(() => store.dispatch({ type: "next" }));
  await deliver();
  expect(signals()).toEqual([{ kind: "video-query" }]);
  expect(sent.map((message) => message.type)).toEqual(["hello", "signal", "state"]);
});

it("says the sound is off when the audience's browser muted a video with sound", async () => {
  const { status, report } = await presenterWithAudience();
  await report({ muted: true });
  expect(
    within(status).getByText("Sound off on the audience screen. Click it once, or press k there."),
  ).toBeVisible();
});

it("says nothing about sound while the audience video plays as authored", async () => {
  const { status, report } = await presenterWithAudience();
  await report({ muted: false });
  expect(within(status).getByText("0:02 / 0:06")).toBeVisible();
  expect(within(status).queryByText(/Sound off/)).toBeNull();
});
