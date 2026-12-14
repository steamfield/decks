import { act, render, screen } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";
import { RemoteClock } from "./remote-clock";

/** The remote clock for a deck with a 20-minute talk length, on fake timers. */
function remoteClock() {
  vi.useFakeTimers();
  const view = render(
    <RemoteClock
      position={{ type: "position", slide: 1, click: 0, elapsed: null, received: 0 }}
      duration={20}
    />,
  );
  onTestFinished(() => {
    view.unmount();
    vi.useRealTimers();
  });
  return {
    /** The relay reports the talk time `elapsed` seconds in, received just now. */
    report(elapsed: number) {
      view.rerender(
        <RemoteClock
          position={{
            type: "position",
            slide: 1,
            click: 0,
            elapsed: elapsed * 1000,
            received: performance.now(),
          }}
          duration={20}
        />,
      );
    },
  };
}

function remaining() {
  return screen.getByRole("timer", { name: "Time remaining" });
}

it("the remote shows the time left before the start and counts down from the relay's time", async () => {
  const clock = remoteClock();
  expect(remaining()).toHaveTextContent("20:00 left");
  clock.report(10 * 60);
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(remaining()).toHaveTextContent("09:58 left");
  expect(remaining()).toHaveAccessibleDescription("10:02 elapsed");
  expect(remaining()).toHaveAttribute("data-tone", "normal");
});

it("the remote takes the warning tone at 5:00 left and the error tone at 1:00 left", async () => {
  const clock = remoteClock();
  clock.report(14 * 60 + 59);
  expect(remaining()).toHaveAttribute("data-tone", "normal");
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(remaining()).toHaveTextContent("05:00 left");
  expect(remaining()).toHaveAttribute("data-tone", "warning");
  clock.report(19 * 60);
  expect(remaining()).toHaveTextContent("01:00 left");
  expect(remaining()).toHaveAttribute("data-tone", "error");
});

it("past zero the remote shows the overtime with a plus sign in the error tone", () => {
  remoteClock().report(21 * 60 + 12);
  expect(remaining()).toHaveTextContent(/^\+01:12$/);
  expect(remaining()).toHaveAttribute("data-tone", "error");
});
