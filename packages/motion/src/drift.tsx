/** A slide that is never quite still: a slow camera move over its content, as in film footage. */
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { afterTransition } from "./after-transition";
import {
  createDrift,
  type DriftPath,
  type DriftPose,
  type DriftRange,
  driftFor,
} from "./drift-path";
import { gsap } from "./tokens";
import { useMotionMode } from "./use-motion-mode";

/** Both poses or neither: one alone would be paired with whatever the slide's number gives. */
type DriftProps = Partial<DriftPath> & { readonly children?: ReactNode };

/**
 * The move for the slide this is called on, for a scene that runs it in its own camera. It's
 * undefined where nothing drifts: outside the play view, in instant motion, and on a page with
 * `data-deck-drift="off"` on `<html>`.
 */
export function useDrift(range?: DriftRange): DriftPath | undefined {
  const { no } = useSlide();
  const on = useDriftOn();
  const path = useSame(driftFor(no, range));
  return on ? path : undefined;
}

/**
 * Moves everything inside it slowly, for as long as the slide is up. By default slides take turns
 * going in and coming out; `from`, `to` and the times say otherwise.
 *
 * @throws {Error} When only one of `from` and `to` is given, or a pose or a time can't be used.
 */
export function Drift({ from, to, seconds, easeIn, easeOut, children }: DriftProps): ReactNode {
  if (!from !== !to) throw new Error("Drift needs both from and to, or neither.");
  const { no, isActive, isLeaving } = useSlide();
  const on = useDriftOn();
  const layer = useRef<HTMLDivElement>(null);
  /** Seconds into the round trip. It outlives the effect, so a slide that is called back carries on. */
  const elapsed = useRef(0);
  const own = driftFor(no, { seconds, easeIn, easeOut });
  const path = useSame(from && to ? { ...own, from, to } : own);
  const poseAt = useMemo(() => createDrift(path), [path]);
  const round = 2 * path.seconds;

  // A slide on its way out holds its pose, and one off screen waits in its first.
  useLayoutEffect(() => {
    const element = layer.current;
    if (!element || !on) return;
    const paint = () => frame(element, poseAt(elapsed.current));
    if (!isActive) elapsed.current = 0;
    paint();
    if (!isActive || isLeaving) return;
    let tween: gsap.core.Tween | undefined;
    // It sets off once the slide has arrived, so a transition never measures a moving target.
    const cancel = afterTransition(() => {
      const clock = { seconds: 0 };
      tween = gsap.to(clock, {
        seconds: round,
        duration: round,
        ease: "none",
        repeat: -1,
        onUpdate() {
          elapsed.current = clock.seconds;
          paint();
        },
      });
      tween.time(elapsed.current);
    });
    return () => {
      cancel();
      tween?.kill();
    };
  }, [on, isActive, isLeaving, poseAt, round]);
  useLayoutEffect(() => {
    const element = layer.current;
    if (!on || !element) return;
    return () => {
      element.style.removeProperty("transform");
    };
  }, [on]);

  return (
    <div
      ref={layer}
      data-deck-drifting=""
      // Its own layer, so type glides by fractions of a pixel instead of being set again each frame.
      style={{ width: "100%", height: "100%", willChange: on ? "transform" : undefined }}
    >
      {children}
    </div>
  );
}

/** The path from the render before when nothing in it has changed: one written inline is always new. */
function useSame({ from, to, seconds, easeIn, easeOut }: DriftPath): DriftPath {
  const [fromZoom, fromX, fromY] = [from.zoom, from.x, from.y];
  const [toZoom, toX, toY] = [to.zoom, to.x, to.y];
  return useMemo(
    () => ({
      from: { zoom: fromZoom, x: fromX, y: fromY },
      to: { zoom: toZoom, x: toX, y: toY },
      seconds,
      easeIn,
      easeOut,
    }),
    [fromZoom, fromX, fromY, toZoom, toX, toY, seconds, easeIn, easeOut],
  );
}

function frame(element: HTMLElement, { zoom, x, y }: DriftPose) {
  element.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
}

function useDriftOn(): boolean {
  const { renderContext } = useSlide();
  const live = useMotionMode() === "live";
  const off = useSyncExternalStore(subscribe, isOff, () => true);
  return live && renderContext === "slide" && !off;
}

const isOff = () => document.documentElement.getAttribute("data-deck-drift") === "off";

function subscribe(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributeFilter: ["data-deck-drift"] });
  return () => observer.disconnect();
}
