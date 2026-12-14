/**
 * The presenter's status clock: local time, the talk timer (counting down when a talk length
 * is set), the speaker's pace, the "Set talk length" control and the timer reset.
 */
import { type FormEvent, type ReactElement, useEffect, useState } from "react";
import { useDeckContext, useDeckSelector, usePresentation } from "../hooks";
import {
  countdown,
  elapsedSeconds,
  formatClock,
  isPositiveMinutes,
  paceLabel,
  parseTalkLength,
  plannedStart,
  talkLengthKey,
  talkLengthRecord,
} from "../talk-time";
import "./presenter-clock.css";

const TICK_MS = 1000;

/** Owns the one-second tick, so only the clock and timer render each second. */
export function PresenterClock(): ReactElement {
  const { source } = useDeckContext();
  const { started, reset } = usePresentation();
  const slide = useDeckSelector((state) => state.nav.slide);
  const now = useNow();
  const [talkLength, setTalkLength] = useTalkLength(source.manifest.name);
  const minutes = talkLength ?? source.manifest.duration;
  const elapsed = elapsedSeconds(started, now);
  const arrived = useArrival(slide, started, elapsed);
  const date = new Date(now);
  const clock = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const pace =
    minutes !== undefined && started !== null
      ? paceLabel(arrived, plannedStart(source.manifest.slides, minutes, slide))
      : null;
  return (
    <>
      <time role="timer" aria-label="Local time">
        {clock}
      </time>
      <TalkTimer minutes={minutes} elapsed={elapsed} />
      {/* Present but empty before the start, so the timer does not shift when pace appears. */}
      {minutes !== undefined && <span className="rd-talk-pace">{pace}</span>}
      <TalkLengthControl chosen={talkLength} current={minutes} onChange={setTalkLength} />
      <button type="button" onClick={reset}>
        Reset timer
      </button>
    </>
  );
}

/**
 * The talk timer: time left (or overtime) when a talk length is set, elapsed time otherwise.
 * `data-tone` carries the countdown's urgency for the stylesheet; the elapsed time stays in
 * the description, shown on hover.
 */
export function TalkTimer({
  minutes,
  elapsed,
}: {
  minutes: number | undefined;
  elapsed: number;
}): ReactElement {
  if (minutes === undefined) {
    return (
      <span role="timer" aria-label="Elapsed time" className="rd-talk-timer">
        {formatClock(elapsed)}
      </span>
    );
  }
  const { time, overtime, tone } = countdown(minutes, elapsed);
  return (
    <span
      role="timer"
      aria-label="Time remaining"
      title={`${formatClock(elapsed)} elapsed`}
      data-tone={tone}
      className="rd-talk-timer"
    >
      {time}
      {!overtime && <span className="rd-talk-timer-unit"> left</span>}
    </span>
  );
}

function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(interval);
  }, []);
  return now;
}

/**
 * Seconds into the talk at which the speaker reached the current slide. It is taken again on
 * each slide change and when the timer starts or is reset, so pace holds steady while the
 * speaker stays on a slide.
 */
function useArrival(slide: number, started: number | null, elapsed: number): number {
  const [arrival, setArrival] = useState({ slide, started, elapsed });
  if (arrival.slide === slide && arrival.started === started) return arrival.elapsed;
  // The tick can be up to a second old when the slide changes, so read the clock afresh.
  const now = elapsedSeconds(started, Date.now());
  setArrival({ slide, started, elapsed: now });
  return now;
}

/**
 * The talk length chosen for this deck in this browser (undefined when none is), and its
 * setter, which saves it to localStorage or clears it so the deck config applies again.
 */
function useTalkLength(deck: string): [number | undefined, (minutes: number | undefined) => void] {
  const [minutes, setMinutes] = useState(() => loadTalkLength(deck));
  function change(next: number | undefined) {
    saveTalkLength(deck, next);
    setMinutes(next);
  }
  return [minutes, change];
}

function loadTalkLength(deck: string): number | undefined {
  try {
    return parseTalkLength(window.localStorage.getItem(talkLengthKey(deck)));
  } catch {
    // Storage can be blocked (private mode): the deck config's length applies.
    return undefined;
  }
}

function saveTalkLength(deck: string, minutes: number | undefined): void {
  try {
    if (minutes === undefined) window.localStorage.removeItem(talkLengthKey(deck));
    else window.localStorage.setItem(talkLengthKey(deck), talkLengthRecord(minutes));
  } catch {
    // See loadTalkLength: without storage the length holds for this window only.
  }
}

/**
 * "Set talk length": a small form above the status bar to set the length, starting from the
 * one in effect, or to clear the one chosen here (`chosen`) so the config applies again.
 */
function TalkLengthControl({
  chosen,
  current,
  onChange,
}: {
  chosen: number | undefined;
  current: number | undefined;
  onChange: (minutes: number | undefined) => void;
}): ReactElement {
  const [open, setOpen] = useState(false);
  function apply(next: number | undefined) {
    onChange(next);
    setOpen(false);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(new FormData(event.currentTarget).get("minutes"));
    if (isPositiveMinutes(value)) apply(value);
  }
  return (
    <div className="rd-talk-length">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        Set talk length
      </button>
      {open && (
        <form
          aria-label="Talk length"
          onSubmit={submit}
          onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
        >
          <label>
            Minutes
            <input
              name="minutes"
              type="number"
              min="1"
              step="any"
              required
              defaultValue={current}
              // biome-ignore lint/a11y/noAutofocus: The speaker opened this form to type a length.
              autoFocus
            />
          </label>
          <button type="submit">Set</button>
          {chosen !== undefined && (
            <button type="button" onClick={() => apply(undefined)}>
              Clear
            </button>
          )}
        </form>
      )}
    </div>
  );
}
