import { expect, it, onTestFinished, vi } from "vitest";
import { playVideo } from "./video-control";

/**
 * A video element whose play() (a browser API jsdom lacks) fails with each of `refusals` in
 * turn, then succeeds. `calls` records whether the element was muted at each call.
 */
function videoThatRefuses(src: string, refusals: DOMException[]) {
  const video = document.createElement("video");
  video.src = src;
  const calls: { muted: boolean }[] = [];
  let paused = true;
  Object.defineProperty(video, "paused", { get: () => paused });
  video.play = () => {
    calls.push({ muted: video.muted });
    const refusal = refusals.shift();
    if (refusal) return Promise.reject(refusal);
    paused = false;
    return Promise.resolve();
  };
  return { video, calls };
}

/** Records what console.error receives until the test ends. */
function recordConsoleErrors(): unknown[][] {
  const errors: unknown[][] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => errors.push(args);
  onTestFinished(() => {
    console.error = original;
  });
  return errors;
}

const refusal = (name: string) => new DOMException(`play() refused: ${name}`, name);

it("retries muted when the autoplay policy refuses sound, and plays", async () => {
  const errors = recordConsoleErrors();
  const { video, calls } = videoThatRefuses("/clip.mp4", [refusal("NotAllowedError")]);
  playVideo(video);
  await vi.waitFor(() => expect(video.paused).toBe(false));
  expect(calls).toEqual([{ muted: false }, { muted: true }]);
  expect(video.muted).toBe(true);
  expect(errors).toEqual([]);
});

it("logs one error naming the src when play() fails for another reason", async () => {
  const errors = recordConsoleErrors();
  const cause = refusal("NotSupportedError");
  const { video, calls } = videoThatRefuses("/clip.mp4", [cause]);
  playVideo(video);
  await vi.waitFor(() => expect(errors).toHaveLength(1));
  expect(errors).toEqual([[expect.any(Error)]]);
  expect(errors[0]?.[0]).toMatchObject({
    message: expect.stringMatching(/\/clip\.mp4 failed to play$/),
    cause,
  });
  expect(calls).toEqual([{ muted: false }]);
  expect(video.paused).toBe(true);
});

it("does not log a play() that a pause interrupted", async () => {
  const errors = recordConsoleErrors();
  playVideo(videoThatRefuses("/interrupted.mp4", [refusal("AbortError")]).video);
  // A later failure that is logged shows the interrupted one has been handled by then.
  playVideo(videoThatRefuses("/sentinel.mp4", [refusal("NotSupportedError")]).video);
  await vi.waitFor(() => expect(errors).toHaveLength(1));
  expect(errors).toEqual([
    [
      expect.objectContaining({
        message: expect.stringMatching(/\/sentinel\.mp4 failed to play$/),
      }),
    ],
  ]);
});
