import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type Progress, withDeadline } from "./film-deadline";

beforeEach(() => {
  vi.useFakeTimers();
  return () => vi.useRealTimers();
});
afterEach(() => vi.clearAllTimers());

const start = (): Progress => ({ pass: "measurement", time: 0, busy: "none" });

it("names the pass, the time and the probe when a step stops moving for a minute", async () => {
  const progress = start();
  const run = withDeadline("03-2.png", progress, () => new Promise(() => {}));
  const failure = expect(run).rejects.toThrow(
    "03-2.png stopped moving for 60 s in capture at 480 ms. Last busy probe: gsap tween.",
  );
  Object.assign(progress, { pass: "capture", time: 480, busy: "gsap tween" });
  await vi.advanceTimersByTimeAsync(60_000);
  await failure;
});

it("lets a slow step finish as long as it keeps moving", async () => {
  const progress = start();
  const run = withDeadline("03-2.png", progress, async () => {
    for (let i = 0; i < 4; i++) {
      await new Promise((done) => setTimeout(done, 40_000));
      progress.moved?.();
    }
    return "filmed";
  });
  await vi.advanceTimersByTimeAsync(160_000);
  expect(await run).toBe("filmed");
});
