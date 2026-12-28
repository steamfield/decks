/** Puts a live canvas on a slide, and tells the slide what to show. */
import { useSlide, useSlideScale } from "@react-decks/runtime";
import { type RefCallback, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { useMotionMode } from "../use-motion-mode";
import { hostOf, type LiveCanvas, type LiveScene } from "./live-canvas";

/** What a slide shows for a live canvas. */
export interface LiveCanvasOnSlide<S extends LiveScene> {
  /** `live` when the canvas shows the scene, `still` when the slide has to show its own picture. */
  readonly state: "opening" | "live" | "still";
  /** The scene, on the slide that has the canvas, from the moment it has opened. */
  readonly scene: S | undefined;
  /** Goes on the element the canvas fills. */
  readonly ref: RefCallback<HTMLElement>;
}

/**
 * Shares `canvas` with the slide this is called on. The active slide in the play view has it.
 *
 * @throws {Error} When the canvas wasn't made by `createLiveCanvas`.
 */
export function useLiveCanvas<S extends LiveScene>(canvas: LiveCanvas<S>): LiveCanvasOnSlide<S> {
  const host = hostOf(canvas);
  const { isActive, isLeaving, renderContext } = useSlide();
  const scale = useSlideScale();
  const moving = useMotionMode() === "live" && renderContext === "slide";
  const isCurrent = isActive && !isLeaving;
  const hasCanvas = isCurrent && moving;
  const { status, scene } = useSyncExternalStore(host.subscribe, host.progress);
  const [element, ref] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (isCurrent) return host.use();
  }, [host, isCurrent]);
  useLayoutEffect(() => {
    if (isCurrent && !moving) host.standIn();
  }, [host, isCurrent, moving]);
  useLayoutEffect(() => {
    if (hasCanvas) host.scale = scale;
  }, [host, hasCanvas, scale]);
  // Every slide in a commit lets go before one takes, so the canvas can go from one to the next.
  useLayoutEffect(() => {
    if (!hasCanvas || !element) return;
    host.take(element);
    return () => host.leave(element);
  }, [host, hasCanvas, element]);

  // A neighbour's too, so its picture has loaded by the time the slide arrives.
  const showsStill = !moving || isLeaving || status === "failed" || status === "late";
  const showsScene = hasCanvas && status === "live";
  return {
    state: showsStill ? "still" : showsScene ? "live" : "opening",
    scene: hasCanvas ? scene : undefined,
    ref,
  };
}
