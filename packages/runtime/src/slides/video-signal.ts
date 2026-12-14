/**
 * The current slide's video across windows. The audience window reports its active video's
 * playback as `video-state` signals and toggles it on a `video-toggle`; the presenter keeps the
 * latest report for its slide and sends the toggle, for its button and for `k`. Signals are not
 * replayed, so a presenter that opens, reloads or returns from the overview sends a
 * `video-query` and the audience reports again. Its own copy of the video is a still frame and
 * is never toggled.
 */
import type { DeckSignal } from "@react-decks/core";
import { type RefObject, useEffect, useSyncExternalStore } from "react";
import { useDeckContext } from "../hooks";
import type { DeckStore } from "../store/store";
import { registerActiveVideo, toggleActiveVideo } from "./video-control";

/** What the audience window reports about its active video. */
export type AudienceVideoState = Extract<DeckSignal, { kind: "video-state" }>;

/** Media events after which the audience's report may have changed. */
const PLAYBACK_EVENTS = [
  "play",
  "pause",
  "timeupdate",
  "seeked",
  "volumechange",
  "loadedmetadata",
  "durationchange",
] as const;

// The latest report each presenter store received, dropped when its slide changes.
const audienceVideos = new WeakMap<DeckStore, AudienceVideoState>();
const audienceListeners = new Set<() => void>();
// The audience video that reports and answers toggles: the one `k` toggles in this window.
let reporting: HTMLVideoElement | undefined;

/**
 * Plays or pauses the current slide's video for `store`'s window. The presenter sends the
 * toggle to the audience and returns false while no report for its slide has arrived; any other
 * window toggles its own active video and returns false when there is none.
 */
export function toggleDeckVideo(store: DeckStore): boolean {
  if (store.getState().view !== "presenter") return toggleActiveVideo();
  if (!audienceVideoFor(store)) return false;
  store.signal({ kind: "video-toggle" });
  return true;
}

/**
 * The audience's latest report for the presenter's current slide, or undefined before one
 * arrives. Mounted once in the presenter, it is what lets `toggleDeckVideo` signal.
 */
export function useAudienceVideo(store: DeckStore): AudienceVideoState | undefined {
  useEffect(() => {
    const offSignal = store.onSignal((signal) => {
      if (signal.kind !== "video-state") return;
      audienceVideos.set(store, signal);
      notifyAudienceListeners();
    });
    const offStore = store.subscribe(() => {
      const known = audienceVideos.get(store);
      if (!known || known.slide === store.getState().nav.slide) return;
      audienceVideos.delete(store);
      notifyAudienceListeners();
    });
    store.signal({ kind: "video-query" });
    return () => {
      offSignal();
      offStore();
      audienceVideos.delete(store);
    };
  }, [store]);
  return useSyncExternalStore(subscribeToAudience, () => audienceVideoFor(store));
}

/**
 * Makes the active slide's video the one `k` toggles, reports its playback to the other
 * windows at most once per animation frame, and toggles it when another window asks.
 */
export function useActiveVideoSignals(
  ref: RefObject<HTMLVideoElement | null>,
  options: { active: boolean; slide: number; start: number; end?: number; muted: boolean },
): void {
  const { store } = useDeckContext();
  const { active, slide, start, end, muted } = options;
  useEffect(() => {
    const video = ref.current;
    if (!active || !video) return;
    const release = registerActiveVideo(video);
    reporting = video;
    let request: number | undefined;
    const report = () => {
      request ??= requestAnimationFrame(() => {
        request = undefined;
        const state = describePlayback(video, { slide, start, end, muted });
        if (state && reporting === video) store.signal(state);
      });
    };
    for (const type of PLAYBACK_EVENTS) video.addEventListener(type, report);
    report();
    const offSignal = store.onSignal((signal) => {
      if (reporting !== video) return;
      if (signal.kind === "video-toggle") toggleActiveVideo();
      if (signal.kind === "video-query") report();
    });
    return () => {
      offSignal();
      for (const type of PLAYBACK_EVENTS) video.removeEventListener(type, report);
      if (request !== undefined) cancelAnimationFrame(request);
      if (reporting === video) reporting = undefined;
      release();
    };
  }, [ref, store, active, slide, start, end, muted]);
}

/**
 * The report for `video`, with times inside its trim. `muted` is true only when the browser
 * silenced a video the author gave sound. Undefined until the file's duration is known.
 */
function describePlayback(
  video: HTMLVideoElement,
  clip: { slide: number; start: number; end?: number; muted: boolean },
): AudienceVideoState | undefined {
  if (!Number.isFinite(video.duration)) return undefined;
  const length = (clip.end ?? video.duration) - clip.start;
  return {
    kind: "video-state",
    slide: clip.slide,
    playing: !video.paused,
    time: Math.min(Math.max(video.currentTime - clip.start, 0), length),
    duration: length,
    muted: video.muted && !clip.muted,
  };
}

function audienceVideoFor(store: DeckStore): AudienceVideoState | undefined {
  const known = audienceVideos.get(store);
  return known?.slide === store.getState().nav.slide ? known : undefined;
}

function subscribeToAudience(listener: () => void): () => void {
  audienceListeners.add(listener);
  return () => {
    audienceListeners.delete(listener);
  };
}

function notifyAudienceListeners(): void {
  for (const listener of [...audienceListeners]) listener();
}
