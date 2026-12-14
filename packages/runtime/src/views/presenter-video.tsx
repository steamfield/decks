/**
 * The presenter's control for the audience's video on the current slide: its progress, a play
 * or pause button, and a notice when the audience's browser silenced it. Hidden until the
 * audience window reports a video for this slide.
 */
import type { ReactElement } from "react";
import { useDeckContext, useDeckSelector } from "../hooks";
import { type AudienceVideoState, toggleDeckVideo, useAudienceVideo } from "../slides/video-signal";
import "./presenter-video.css";

/** Shown in the presenter's status bar on a slide with a video. */
export function PresenterVideo(): ReactElement | null {
  const { store } = useDeckContext();
  // Read so the control re-renders, and hides, as soon as the slide changes.
  useDeckSelector((state) => state.nav.slide);
  const video = useAudienceVideo(store);
  if (!video) return null;
  return (
    <div className="rd-presenter-video">
      <button type="button" onClick={() => toggleDeckVideo(store)}>
        {video.playing ? "Pause" : "Play"}
      </button>
      <span>{formatProgress(video)}</span>
      {video.muted && (
        <span role="status" className="rd-presenter-video-muted">
          Sound off on the audience screen. Click it once, or press k there.
        </span>
      )}
    </div>
  );
}

/** "0:02 / 0:06": whole seconds played and the clip's length. */
function formatProgress(video: AudienceVideoState): string {
  return `${formatTime(video.time)} / ${formatTime(video.duration)}`;
}

function formatTime(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
