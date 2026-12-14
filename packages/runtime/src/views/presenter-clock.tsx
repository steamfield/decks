/**
 * The presenter's status clock: local time, the talk timer (counting down when a talk length
 * is set), the speaker's pace, the "Set talk length" control and the timer reset.
 */
import {
  type FormEvent,
  type ReactElement,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
} from "react";
import { useDeckContext, useDeckSelector, usePresentation } from "../hooks";
import {
  arriveAt,
  countdown,
  elapsedSeconds,
  formatClock,
  isPositiveMinutes,
  paceFor,
  parseTalkLength,
  parseTimerRecord,
  startTiming,
  type TalkTiming,
  talkLengthKey,
  talkLengthRecord,
  timerKey,
} from "../talk-time";
import "./presenter-clock.css";

const TICK_MS = 1000;

/** Owns the one-second tick, so only the clock and timer render each second. */
export function PresenterClock(): ReactElement {
  const { source } = useDeckContext();
  const deck = source.manifest.name;
  const { started, reset } = usePresentation();
  const slide = useDeckSelector((state) => state.nav.slide);
  const now = useNow();
  const [talkLength, setTalkLength] = useTalkLength(deck);
  const minutes = talkLength ?? source.manifest.duration;
  const timing = useTiming(deck, started, slide);
  const date = new Date(now);
  const clock = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  return (
    <>
      <time role="timer" aria-label="Local time">
        {clock}
      </time>
      <TalkTimer minutes={minutes} elapsed={elapsedSeconds(started, now)} />
      {/* Present but empty before the start, so the timer does not shift when pace appears. */}
      {minutes !== undefined && (
        <span className="rd-talk-pace">
          {timing && paceFor(source.manifest.slides, minutes, timing)}
        </span>
      )}
      <TalkLengthControl chosen={talkLength} current={minutes} onChange={setTalkLength} />
      <button type="button" onClick={reset}>
        Reset timer
      </button>
    </>
  );
}

/**
 * The talk timer: time left (or overtime) when a talk length is set, elapsed time otherwise.
 * `data-tone` carries the countdown's urgency for the stylesheet. The countdown takes focus,
 * and its description, the elapsed time, shows on hover and focus.
 */
export function TalkTimer({
  minutes,
  elapsed,
}: {
  minutes: number | undefined;
  elapsed: number;
}): ReactElement {
  const elapsedId = useId();
  if (minutes === undefined) {
    return (
      <div className="rd-talk-clock">
        <span role="timer" aria-label="Elapsed time" className="rd-talk-timer">
          {formatClock(elapsed)}
        </span>
      </div>
    );
  }
  const { time, overtime, tone } = countdown(minutes, elapsed);
  return (
    <div className="rd-talk-clock">
      <span
        role="timer"
        aria-label="Time remaining"
        aria-describedby={elapsedId}
        data-tone={tone}
        className="rd-talk-timer"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: Focus reveals the elapsed time, as hover does.
        tabIndex={0}
      >
        {time}
        {!overtime && <span className="rd-talk-timer-unit"> left</span>}
      </span>
      <span id={elapsedId} className="rd-talk-elapsed">
        {`${formatClock(elapsed)} elapsed`}
      </span>
    </div>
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
 * The running timer's start slide and the speaker's arrival on the current slide, for pace;
 * null while the timer is stopped. A remount (a reload, a return from overview) picks up the
 * record `<Deck>` saved, so pace carries on rather than restarting mid-slide.
 */
function useTiming(deck: string, started: number | null, slide: number): TalkTiming | null {
  const [timing, setTiming] = useState(() => loadTiming(deck));
  const next =
    started === null
      ? null
      : timing?.started === started
        ? arriveAt(timing, slide, Date.now())
        : startTiming(started, slide);
  if (next !== timing) setTiming(next);
  return next;
}

function loadTiming(deck: string): TalkTiming | null {
  try {
    return parseTimerRecord(window.sessionStorage.getItem(timerKey(deck)));
  } catch {
    // Storage can be blocked: pace then counts from when this window saw the timer start.
    return null;
  }
}

// Windows of this page that show a talk length; storage events reach only the other windows.
const talkLengthListeners = new Set<() => void>();
// The talk length chosen in this page, used only when storage is unavailable.
const localTalkLength = new Map<string, number | undefined>();

function subscribeTalkLength(listener: () => void): () => void {
  talkLengthListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    talkLengthListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * The talk length chosen for this deck in this browser (undefined when none is), and its
 * setter, which saves it to localStorage or clears it so the deck config applies again. A
 * choice made in another window or tab arrives through the storage event.
 */
function useTalkLength(deck: string): [number | undefined, (minutes: number | undefined) => void] {
  const minutes = useSyncExternalStore(subscribeTalkLength, () => loadTalkLength(deck));
  function change(next: number | undefined) {
    saveTalkLength(deck, next);
    for (const listener of talkLengthListeners) listener();
  }
  return [minutes, change];
}

function loadTalkLength(deck: string): number | undefined {
  try {
    return parseTalkLength(window.localStorage.getItem(talkLengthKey(deck)));
  } catch {
    // Storage can be blocked (private mode): the choice holds for this page only.
    return localTalkLength.get(deck);
  }
}

function saveTalkLength(deck: string, minutes: number | undefined): void {
  localTalkLength.set(deck, minutes);
  try {
    if (minutes === undefined) window.localStorage.removeItem(talkLengthKey(deck));
    else window.localStorage.setItem(talkLengthKey(deck), talkLengthRecord(minutes));
  } catch {
    // See loadTalkLength.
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
