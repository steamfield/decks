/**
 * A video on a slide: plays where the audience sees it, shows the frame at `start` everywhere
 * else. Scaffold stub; lane 2/a implements it.
 */
import type { ReactElement } from "react";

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

export function Video({ src, label, poster }: VideoProps): ReactElement {
  return (
    <video src={src} aria-label={label} poster={poster} muted playsInline preload="metadata" />
  );
}
