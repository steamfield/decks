/**
 * Talk timing as plain functions: elapsed and remaining time, the timer's tone, pace against
 * the planned slide times, and the saved records that let the timer and a chosen talk length
 * outlive a reload. Callers own the clock and the storage and pass their values in.
 */

/** Remaining time at or below this many seconds takes the warning tone. */
export const WARNING_SECONDS = 5 * 60;
/** Remaining time at or below this many seconds, and any overtime, takes the error tone. */
export const ERROR_SECONDS = 60;
/** A slide reached within this many seconds of its planned start counts as on pace. */
export const PACE_TOLERANCE_SECONDS = 30;

const RECORD_VERSION = 1;

/** How urgent the talk timer looks: its colour in the status bar. */
export type TimerTone = "normal" | "warning" | "error";

/** What the timer shows while a talk length is set. */
export interface Countdown {
  /** The time left ("20:00"), or the time over with a plus sign ("+01:12"). */
  readonly time: string;
  /** True once the talk has run past its length. */
  readonly overtime: boolean;
  readonly tone: TimerTone;
}

/** The minutes a slide plans to take; `time` is unset on slides that share the rest. */
export interface PlannedSlide {
  readonly time?: number;
}

/**
 * A running timer: when it started (epoch ms) and on which slide, and the slide the speaker
 * is on with when they reached it (epoch ms). This is the record saved for a reload.
 */
export interface TalkTiming {
  readonly started: number;
  readonly startSlide: number;
  readonly slide: number;
  readonly arrived: number;
}

/** The timing of a timer that started at `started` (epoch ms) on slide `slide`. */
export function startTiming(started: number, slide: number): TalkTiming {
  return { started, startSlide: slide, slide, arrived: started };
}

/** The timing after the speaker is seen on `slide` at `now`; unchanged on the same slide. */
export function arriveAt(timing: TalkTiming, slide: number, now: number): TalkTiming {
  return timing.slide === slide ? timing : { ...timing, slide, arrived: now };
}

/** Whole seconds since the timer started at `started` (epoch ms); 0 while it is stopped. */
export function elapsedSeconds(started: number | null, now: number): number {
  if (started === null) return 0;
  return Math.max(0, Math.floor((now - started) / 1000));
}

/** Formats seconds as `mm:ss`, or `h:mm:ss` from an hour on. */
export function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const secondsPart = pad(seconds % 60);
  if (seconds < 3600) return `${pad(minutes)}:${secondsPart}`;
  return `${Math.floor(seconds / 3600)}:${pad(minutes % 60)}:${secondsPart}`;
}

/** The countdown for a talk of `minutes` after `elapsed` seconds. */
export function countdown(minutes: number, elapsed: number): Countdown {
  const remaining = Math.round(minutes * 60) - elapsed;
  if (remaining < 0) return { time: `+${formatClock(-remaining)}`, overtime: true, tone: "error" };
  return { time: formatClock(remaining), overtime: false, tone: toneFor(remaining) };
}

function toneFor(remaining: number): TimerTone {
  if (remaining <= ERROR_SECONDS) return "error";
  if (remaining <= WARNING_SECONDS) return "warning";
  return "normal";
}

/**
 * Seconds into the talk at which slide `slideNo` (1-based) is planned to start. Slides with a
 * `time` take it; the others share what is left of `minutes` evenly.
 */
export function plannedStart(
  slides: readonly PlannedSlide[],
  minutes: number,
  slideNo: number,
): number {
  const timed = slides.reduce((sum, slide) => sum + (slide.time ?? 0), 0);
  const untimed = slides.filter((slide) => slide.time === undefined).length;
  const share = untimed === 0 ? 0 : Math.max(0, minutes - timed) / untimed;
  const before = slides.slice(0, slideNo - 1);
  return Math.round(before.reduce((sum, slide) => sum + (slide.time ?? share), 0) * 60);
}

/**
 * Compares when the speaker reached the current slide (`arrived`, seconds into the talk) with
 * its planned start: "on pace", "1:30 behind" or "1:00 ahead".
 */
export function paceLabel(arrived: number, planned: number): string {
  const drift = arrived - planned;
  if (Math.abs(drift) <= PACE_TOLERANCE_SECONDS) return "on pace";
  const amount = Math.abs(drift);
  const text = `${Math.floor(amount / 60)}:${pad(amount % 60)}`;
  return drift > 0 ? `${text} behind` : `${text} ahead`;
}

/**
 * The speaker's pace on the current slide of `timing`. The timer starts on the speaker's first
 * move, so the plan is counted from the slide it started on, not from the deck's first slide.
 */
export function paceFor(
  slides: readonly PlannedSlide[],
  minutes: number,
  timing: TalkTiming,
): string {
  const planned =
    plannedStart(slides, minutes, timing.slide) - plannedStart(slides, minutes, timing.startSlide);
  return paceLabel(elapsedSeconds(timing.started, timing.arrived), planned);
}

/** The sessionStorage key for a deck's running timer. */
export function timerKey(deck: string): string {
  return `react-decks:timer:${deck}`;
}

/** The localStorage key for the talk length chosen for a deck in this browser. */
export function talkLengthKey(deck: string): string {
  return `react-decks:talk-length:${deck}`;
}

/** Serialises a running timer as a versioned record. */
export function timerRecord(timing: TalkTiming): string {
  return JSON.stringify({ version: RECORD_VERSION, ...timing });
}

/**
 * Reads a saved timer. Returns null for a missing, unreadable or foreign record: a record
 * from another version or a corrupted write is recovered from by starting fresh, and the
 * caller overwrites it, so it never reaches render as an error.
 */
export function parseTimerRecord(raw: string | null): TalkTiming | null {
  const record = parseRecord(raw);
  if (record === null) return null;
  const { started, startSlide, slide, arrived } = record;
  if (!isFiniteNumber(started) || !isFiniteNumber(arrived)) return null;
  if (!isSlideNumber(startSlide) || !isSlideNumber(slide)) return null;
  return { started, startSlide, slide, arrived };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isSlideNumber(value: unknown): value is number {
  return Number.isInteger(value) && typeof value === "number" && value >= 1;
}

/** Serialises a chosen talk length in minutes as a versioned record. */
export function talkLengthRecord(minutes: number): string {
  return JSON.stringify({ version: RECORD_VERSION, minutes });
}

/**
 * Reads a saved talk length in minutes. Returns undefined for a missing, unreadable or foreign
 * record, which the caller treats as no choice made (see parseTimerRecord).
 */
export function parseTalkLength(raw: string | null): number | undefined {
  const minutes = parseRecord(raw)?.minutes;
  return isPositiveMinutes(minutes) ? minutes : undefined;
}

/** True for a finite number of minutes above zero, the only talk length a speaker can set. */
export function isPositiveMinutes(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

function parseRecord(raw: string | null): Record<string, unknown> | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    // Recovery, not a swallowed failure: an unreadable record means nothing was saved.
    return null;
  }
  if (typeof value !== "object" || value === null || !("version" in value)) return null;
  return value.version === RECORD_VERSION ? { ...value } : null;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
