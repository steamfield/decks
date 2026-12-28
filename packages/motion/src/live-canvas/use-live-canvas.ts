/** Puts a live canvas on a slide, and tells the slide what to show. */
import type { RefCallback } from "react";
import type { LiveCanvas, LiveScene } from "./live-canvas";

export interface LiveCanvasOnSlide<S extends LiveScene> {
  /** `live` when the canvas shows the scene, `still` when the slide has to show its own picture. */
  readonly state: "opening" | "live" | "still";
  /** The scene, on the slide that has the canvas, from the moment it has opened. */
  readonly scene: S | undefined;
  /** Goes on the element the canvas fills. */
  readonly ref: RefCallback<HTMLElement>;
}

/** Shares `canvas` with the slide this is called on. The active slide in the play view has it. */
export function useLiveCanvas<S extends LiveScene>(_canvas: LiveCanvas<S>): LiveCanvasOnSlide<S> {
  throw new Error("not implemented");
}
