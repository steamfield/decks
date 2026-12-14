/** The remote presenter's clock: elapsed talk time counted on from the relay's last position. */
import { type ReactElement, useEffect, useState } from "react";
import type { RemoteState } from "./remote-connection";

/** Pads a clock field to two digits. */
export function digits(value: number) {
  return String(value).padStart(2, "0");
}

/** The wall-clock time as `hh:mm`. */
export function localTime(date: Date) {
  return `${digits(date.getHours())}:${digits(date.getMinutes())}`;
}

function readTime() {
  return { local: new Date(), tick: performance.now() };
}

/** The remote's talk timer and local time; owns the one-second tick. */
export function RemoteClock({
  position,
}: {
  position: NonNullable<RemoteState["position"]>;
}): ReactElement {
  const [now, setNow] = useState(readTime);
  useEffect(() => {
    const interval = window.setInterval(() => setNow(readTime()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  const seconds =
    position.elapsed === null
      ? 0
      : Math.floor((position.elapsed + Math.max(0, now.tick - position.received)) / 1000);
  return (
    <>
      <span role="timer" aria-label="Elapsed time">
        {digits(Math.floor(seconds / 60))}:{digits(seconds % 60)}
      </span>
      <time role="timer" aria-label="Local time">
        {localTime(now.local)}
      </time>
    </>
  );
}
