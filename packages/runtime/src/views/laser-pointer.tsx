/**
 * The laser dot. In laser mode (`l`) this window's pointer over the slide becomes the dot and is
 * sent to the deck's other windows; a dot another window sends is drawn here. Positions travel
 * in canvas units measured from the top left of the design area, which sits centred in every
 * frame, so windows of any size or aspect put the dot on the same spot of the slide.
 */
import { type ReactElement, type RefObject, useEffect, useRef, useState } from "react";
import { useDeckContext, useDeckSelector } from "../hooks";
import type { DeckStore } from "../store/store";
import { useLaserMode } from "./laser-mode";
import "./laser-pointer.css";

/** A point in canvas units, relative to the top left of the design area. */
interface CanvasPoint {
  readonly x: number;
  readonly y: number;
}

interface TrailPoint extends CanvasPoint {
  readonly id: number;
}

/** How many earlier positions fade out behind the dot. */
const TRAIL_LENGTH = 6;

/**
 * Mounted inside a view's main slide frame. A slide change starts a fresh layer, so a dot never
 * outlives the slide it pointed at. Capture windows (`?motion=instant`) draw nothing.
 */
export function LaserPointer(): ReactElement | null {
  const slide = useDeckSelector((state) => state.nav.slide);
  if (new URLSearchParams(window.location.search).get("motion") === "instant") return null;
  return <LaserLayer key={slide} />;
}

function LaserLayer(): ReactElement {
  const { source, store } = useDeckContext();
  const design = source.manifest.canvas;
  const laserOn = useLaserMode();
  const layer = useRef<HTMLDivElement>(null);
  const [trail, setTrail] = useState<readonly TrailPoint[]>([]);
  useEffect(
    () =>
      store.onSignal((signal) => {
        if (signal.kind === "laser") setTrail((points) => addToTrail(points, signal));
        else if (signal.kind === "laser-off") setTrail([]);
      }),
    [store],
  );
  usePointerLaser(layer, { on: laserOn, design, store, draw: setTrail });
  const dot = trail.at(-1);
  return (
    <div
      ref={layer}
      className={laserOn ? "rd-laser rd-laser-local" : "rd-laser"}
      style={{ width: design.width, height: design.height }}
    >
      {trail.slice(0, -1).map((point) => (
        <div key={point.id} className="rd-laser-trail" style={{ left: point.x, top: point.y }} />
      ))}
      {dot && (
        <div
          role="img"
          aria-label="Laser pointer"
          className="rd-laser-dot"
          style={{ left: dot.x, top: dot.y }}
        />
      )}
    </div>
  );
}

/**
 * While `on`, follows the pointer over the frame around `layer`: draws it here and sends it to
 * the other windows at most once per animation frame, and sends `laser-off` when the pointer
 * leaves the frame, when laser mode ends, when the layer unmounts, and when the window is hidden
 * or unloaded (a reload or an app switch fires no `pointerleave` and runs no React cleanup).
 */
function usePointerLaser(
  layer: RefObject<HTMLDivElement | null>,
  options: {
    on: boolean;
    design: { width: number; height: number };
    store: DeckStore;
    draw: (update: (points: readonly TrailPoint[]) => readonly TrailPoint[]) => void;
  },
): void {
  const { on, design, store, draw } = options;
  useEffect(() => {
    const frame = layer.current?.closest<HTMLElement>("#deck-frame");
    if (!on || !frame) return;
    let pending: { clientX: number; clientY: number } | undefined;
    let request: number | undefined;
    let shown = false;
    const flush = () => {
      request = undefined;
      if (!pending) return;
      const point = toCanvasPoint(pending, frame.getBoundingClientRect(), frame, design);
      pending = undefined;
      shown = true;
      draw((points) => addToTrail(points, point));
      store.signal({ kind: "laser", ...point });
    };
    const move = (event: PointerEvent) => {
      pending = { clientX: event.clientX, clientY: event.clientY };
      request ??= requestAnimationFrame(flush);
    };
    const hide = () => {
      if (request !== undefined) cancelAnimationFrame(request);
      request = undefined;
      pending = undefined;
      if (!shown) return;
      shown = false;
      draw(() => []);
      store.signal({ kind: "laser-off" });
    };
    const hideWhenHidden = () => {
      if (document.visibilityState === "hidden") hide();
    };
    frame.addEventListener("pointermove", move);
    frame.addEventListener("pointerleave", hide);
    window.addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", hideWhenHidden);
    return () => {
      frame.removeEventListener("pointermove", move);
      frame.removeEventListener("pointerleave", hide);
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", hideWhenHidden);
      hide();
    };
  }, [layer, on, design, store, draw]);
}

/**
 * Converts a pointer position in window pixels to canvas units. The frame is transform-scaled,
 * so its on-screen rectangle divided by its layout width gives the scale; the design area is
 * centred in the frame's extra canvas.
 */
function toCanvasPoint(
  pointer: { clientX: number; clientY: number },
  rect: { left: number; top: number; width: number },
  layout: { offsetWidth: number; offsetHeight: number },
  design: { width: number; height: number },
): CanvasPoint {
  const scale = rect.width / layout.offsetWidth;
  return {
    x: (pointer.clientX - rect.left) / scale - (layout.offsetWidth - design.width) / 2,
    y: (pointer.clientY - rect.top) / scale - (layout.offsetHeight - design.height) / 2,
  };
}

let nextTrailId = 0;

/** Appends `point` as the new dot and keeps the last few positions as its trail. */
function addToTrail(points: readonly TrailPoint[], point: CanvasPoint): readonly TrailPoint[] {
  nextTrailId += 1;
  return [...points.slice(-TRAIL_LENGTH), { id: nextTrailId, x: point.x, y: point.y }];
}
