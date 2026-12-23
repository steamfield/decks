/** Drives one seekable track from the last painted pose, even between frames. */

/** A turn preserves speed magnitude. Constant acceleration covers the remaining distance by the deadline. */
export function playClock(duration: number, seek: (time: number) => void, finish: () => void) {
  let position = 0;
  let speed = 1;
  let target = duration;
  let origin = 0;
  let started = performance.now();
  let span = duration;
  let initial = 1;
  let revision = 0;
  let frame = requestAnimationFrame(tick);

  function aim(end: number, limit: number) {
    revision++;
    target = end;
    origin = position;
    started = performance.now();
    initial = speed;
    span = Math.min(limit, Math.abs(target - origin) / speed);
  }

  function tick(now: number) {
    const elapsed = Math.max(0, now - started);
    const distance = Math.abs(target - origin);
    const acceleration = span ? (distance - initial * span) / (span * span) : 0;
    speed = initial + 2 * acceleration * Math.min(span, elapsed);
    position =
      elapsed >= span
        ? target
        : origin + Math.sign(target - origin) * elapsed * (initial + acceleration * elapsed);
    // A seek can reverse even on the last frame. Finish cancels the reserved frame.
    const before = revision;
    frame = requestAnimationFrame(tick);
    seek(position);
    if (before === revision && elapsed >= span) finish();
  }

  return {
    cancel: () => cancelAnimationFrame(frame),
    reverse: () => aim(target === 0 ? duration : 0, 300),
    hurry: () => aim(target, 160),
  };
}
