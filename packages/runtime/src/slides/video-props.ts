/**
 * The props of `<Video>` and their checks: parsing `start` and `end` from seconds or `m:ss`, and
 * the "Video <prop> must ..." errors a slide shows for an invalid prop.
 */

export interface VideoProps {
  /** The file, usually under the deck's `public/` folder (`/clip.mp4`). */
  readonly src: string;
  /** The accessible name, read by screen readers and shown nowhere else. */
  readonly label: string;
  /** An image shown before the first frame decodes. */
  readonly poster?: string;
  /** Where playback starts, in seconds or `m:ss`; 0 by default. */
  readonly start?: number | string;
  /** Where playback stops, in seconds or `m:ss`; the end of the file by default. */
  readonly end?: number | string;
  /** The click on which it starts playing; without it, it plays when the slide opens. */
  readonly at?: number;
  /** Return to `start` at `end` and keep playing. */
  readonly loop?: boolean;
  /** Play without sound. */
  readonly muted?: boolean;
}

/**
 * The trim in seconds and the click to play on, after checking every prop that can be checked
 * before the file loads.
 *
 * @throws {Error} When `src` or `label` is missing or empty, `at` is negative or fractional,
 *   `start` or `end` is not seconds or `m:ss`, or `start` is not before `end`.
 */
export function checkVideoProps(props: VideoProps): { start: number; end?: number; at: number } {
  // MDX does not type-check props, and a video with no source never loads a frame, which would
  // hold settled() until a capture times out.
  if (typeof props.src !== "string" || props.src.trim() === "")
    throw new Error(`Video src must be a non-empty path or URL, got ${shown(props.src)}`);
  if (typeof props.label !== "string" || props.label.trim() === "")
    throw new Error(`Video label must not be empty, got ${shown(props.label)}`);
  const at = props.at ?? 0;
  if (!Number.isInteger(at) || at < 0)
    throw new Error(`Video at must be a whole number of clicks, 0 or more, got ${shown(at)}`);
  const start = props.start === undefined ? 0 : seconds("start", props.start);
  const end = props.end === undefined ? undefined : seconds("end", props.end);
  if (end !== undefined && start >= end)
    throw new Error(
      `Video start must be before end (${shown(props.end)}), got ${shown(props.start)}`,
    );
  return { start, end, at };
}

const clockTime = /^(\d+):([0-5]\d(?:\.\d+)?)$/;
const plainSeconds = /^\d+(?:\.\d+)?$/;

function seconds(prop: "start" | "end", value: number | string): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === "string" && plainSeconds.test(value)) return Number(value);
  const clock = typeof value === "string" ? clockTime.exec(value) : null;
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  throw new Error(`Video ${prop} must be seconds or m:ss, got ${shown(value)}`);
}

/**
 * The error for a `start` at or past the file's `duration`, or undefined when it is within it.
 * `authored` is the prop as written, for the message.
 */
export function startPastDuration(
  src: string,
  authored: VideoProps["start"],
  start: number,
  duration: number,
): Error | undefined {
  if (!(start >= duration)) return undefined;
  return new Error(
    `Video start must be before the end of ${src} (${duration} s), got ${shown(authored)}`,
  );
}

function shown(value: unknown): string {
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}
