/**
 * A video on a slide. It plays only on the active slide of the play view, where the audience
 * sees it, and shows the frame at `start`, muted and paused, in every other context. Under
 * instant motion it does not start by itself; a viewer who prefers reduced motion gets a
 * "Play video" button instead. Capture tools open with instant motion and get the plain frame.
 */
import {
  type ReactElement,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useSlide } from "../hooks";
import { registerSettleProbe } from "../settle/settle";
import { playVideo, registerActiveVideo, toggleVideo } from "./video-control";
import "./video.css";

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
 * Renders the video for the slide's context: playing on the active slide once its click is
 * reached, the still frame at `start` everywhere else.
 *
 * @throws {Error} When `label` is missing or empty, `at` is negative or fractional, `start` or
 *   `end` is not seconds or `m:ss`, `start` is not before `end`, or, once the file's metadata
 *   loads, `start` is past its duration.
 */
export function Video(props: VideoProps): ReactElement {
  const { src, label, poster, loop = false, muted = false } = props;
  const { start, end, at } = checkVideoProps(props);
  const { renderContext, isActive, clicks } = useSlide();
  const live = useSyncExternalStore(subscribeToMotionMode, isMotionLive);
  const reducedMotion = useSyncExternalStore(subscribeToReducedMotion, prefersReducedMotion);
  const video = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(true);
  const [failure, setFailure] = useState<Error>();
  const playing = isActive && live && clicks >= at;
  useFrameProbe(video, renderContext !== "slide" || isActive, src);
  useDurationCheck(video, { src, start, authored: props.start, onFailure: setFailure });
  usePlaybackState(video, { playing, muted, isActive, start, src });
  useEffect(() => {
    if (!isActive || !video.current) return undefined;
    return registerActiveVideo(video.current);
  }, [isActive]);
  if (failure) throw failure;

  return (
    <div className="rd-video">
      {/* biome-ignore lint/a11y/useMediaCaption: a deck's videos are demos with no captions track, a decision recorded in the plan. */}
      <video
        ref={video}
        src={src}
        poster={poster}
        aria-label={label}
        playsInline
        preload={renderContext === "slide" ? "auto" : "metadata"}
        onClick={(event) => {
          if (isActive) toggleVideo(event.currentTarget);
        }}
        onPlay={(event) => {
          setPaused(false);
          rewindOutsideTrim(event.currentTarget, start, end);
        }}
        onPause={() => setPaused(true)}
        onTimeUpdate={(event) => stopAtEnd(event.currentTarget, { start, end, loop })}
        onEnded={(event) => {
          if (loop) restart(event.currentTarget, start);
        }}
      />
      {isActive && !live && reducedMotion && paused && (
        <PlayButton onPress={() => video.current && playVideo(video.current)} />
      )}
    </div>
  );
}

function PlayButton({ onPress }: { onPress: () => void }): ReactElement {
  return (
    <button type="button" className="rd-video-play" onClick={onPress}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4 2.5v11l9.5-5.5z" />
      </svg>
      Play video
    </button>
  );
}

/**
 * Puts the element in the state its slide asks for. Entering or leaving the slide, or a new
 * file, trim or `muted`, is a fresh visit: back at `start`, with sound only on the active slide.
 * Within a visit, reaching `at` plays a paused video and going back before it stops and rewinds.
 */
function usePlaybackState(
  ref: RefObject<HTMLVideoElement | null>,
  state: { playing: boolean; muted: boolean; isActive: boolean; start: number; src: string },
): void {
  const { playing, muted, isActive, start, src } = state;
  // The `playing` the element was last put in, so the second effect acts only on a change.
  const applied = useRef(false);
  const startVisit = useEffectEvent((video: HTMLVideoElement) => {
    applied.current = playing;
    if (playing) playVideo(video);
  });
  const rewind = useEffectEvent((video: HTMLVideoElement) => {
    video.currentTime = start;
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new src loads a new file, which starts a fresh visit.
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = muted || !isActive;
    video.currentTime = start;
    startVisit(video);
    return () => video.pause();
  }, [ref, muted, isActive, start, src]);
  useEffect(() => {
    const video = ref.current;
    if (!video || applied.current === playing) return;
    applied.current = playing;
    if (playing) {
      // A video the viewer already started with k or a click keeps its place.
      if (video.paused) playVideo(video);
      return;
    }
    video.pause();
    rewind(video);
  }, [ref, playing]);
}

/**
 * Reports a `start` past the file's duration once the duration is known. The metadata can load
 * before React commits the element, so the current state is checked as well as the event.
 */
function useDurationCheck(
  ref: RefObject<HTMLVideoElement | null>,
  check: {
    src: string;
    start: number;
    authored: VideoProps["start"];
    onFailure: (error: Error) => void;
  },
): void {
  const { src, start, authored, onFailure } = check;
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const checkDuration = () => {
      const problem = startPastDuration(src, authored, start, video.duration);
      if (problem) onFailure(problem);
    };
    if (video.readyState >= video.HAVE_METADATA) checkDuration();
    video.addEventListener("loadedmetadata", checkDuration);
    return () => video.removeEventListener("loadedmetadata", checkDuration);
  }, [ref, src, start, authored, onFailure]);
}

/** Holds `settled()` while a visible video has not decoded the frame it shows. */
function useFrameProbe(
  ref: RefObject<HTMLVideoElement | null>,
  visible: boolean,
  src: string,
): void {
  useLayoutEffect(() => {
    const video = ref.current;
    if (!video || !visible) return;
    return registerSettleProbe(
      () => video.error === null && (video.readyState < video.HAVE_CURRENT_DATA || video.seeking),
      `video ${src}`,
    );
  }, [ref, visible, src]);
}

function stopAtEnd(
  video: HTMLVideoElement,
  trim: { start: number; end: number | undefined; loop: boolean },
): void {
  if (trim.end === undefined || video.paused || video.currentTime < trim.end) return;
  if (trim.loop) {
    restart(video, trim.start);
    return;
  }
  video.pause();
  video.currentTime = trim.end;
}

function restart(video: HTMLVideoElement, start: number): void {
  video.currentTime = start;
  playVideo(video);
}

/** A play from outside the trim, after it stopped at `end` or the file ended, starts at `start`. */
function rewindOutsideTrim(video: HTMLVideoElement, start: number, end: number | undefined): void {
  if (video.currentTime < start || video.currentTime >= (end ?? Number.POSITIVE_INFINITY))
    video.currentTime = start;
}

const motionAttribute = "data-deck-motion";

function subscribeToMotionMode(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: [motionAttribute] });
  return () => observer.disconnect();
}

function isMotionLive(): boolean {
  return document.documentElement.getAttribute(motionAttribute) === "live";
}

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia?.(reducedMotionQuery);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.(reducedMotionQuery).matches === true;
}

/**
 * The trim in seconds and the click to play on, after checking every prop that can be checked
 * before the file loads.
 */
function checkVideoProps(props: VideoProps): { start: number; end?: number; at: number } {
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

function startPastDuration(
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
