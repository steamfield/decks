/**
 * The remote presenter's clock: the talk timer counted on from the relay's last position, as
 * time left when the deck sets a talk length, and the local time.
 */
import { type ReactElement, useEffect, useState } from "react";
import { TalkTimer } from "../views/presenter-clock";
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

/**
 * The remote's talk timer and local time; owns the one-second tick. `duration` is the deck's
 * talk length in minutes (`RemoteDeck.duration`); without it the timer counts up.
 */
export function RemoteClock({
  position,
  duration,
}: {
  position: NonNullable<RemoteState["position"]>;
  duration?: number;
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
      <TalkTimer minutes={duration} elapsed={seconds} />
      <time role="timer" aria-label="Local time">
        {localTime(now.local)}
      </time>
    </>
  );
}
