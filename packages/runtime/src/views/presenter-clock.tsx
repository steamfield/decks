/** The presenter's status clock: local time, the talk timer and its reset. */
import { type ReactElement, useEffect, useState } from "react";
import { usePresentation } from "../hooks";

/** Owns the one-second tick, so only the clock and timer render each second. */
export function PresenterClock(): ReactElement {
  const { started, reset } = usePresentation();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  const elapsed = started === null ? 0 : Math.max(0, Math.floor((now - started) / 1000));
  const date = new Date(now);
  const clock = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const minutes = Math.floor(elapsed / 60);
  const seconds = String(elapsed % 60).padStart(2, "0");
  const timer =
    elapsed >= 3600
      ? `${Math.floor(elapsed / 3600)}:${String(minutes % 60).padStart(2, "0")}:${seconds}`
      : `${String(minutes).padStart(2, "0")}:${seconds}`;
  return (
    <>
      <time role="timer" aria-label="Local time">
        {clock}
      </time>
      <span role="timer" aria-label="Elapsed time">
        {timer}
      </span>
      <button type="button" onClick={reset}>
        Reset timer
      </button>
    </>
  );
}
