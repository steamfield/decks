import {
  afterTransition,
  arrivedByBack,
  duration,
  gsap,
  motionMode,
  useTimeline,
} from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "./timeline-position";

/** Build after child refs exist; entrance and beats share that mount order. */
export function useStageEntrance(
  build: (tl: gsap.core.Timeline) => void,
  opts: { beats?: (tl: gsap.core.Timeline, beat: (n: number) => void) => void } = {},
): void {
  const { clicks, isActive, isLeaving, renderContext } = useSlide();
  const entrance = useRef<gsap.core.Timeline | null>(null);
  const builder = useRef(build);
  const beatBuilder = useRef(opts.beats);
  const wasActive = useRef(false);
  // A hot update keeps the refs and runs the effects again, so they must find the edited builders.
  useLayoutEffect(() => {
    builder.current = build;
    beatBuilder.current = opts.beats;
  });
  useLayoutEffect(() => {
    const tl = gsap.timeline({ paused: true });
    try {
      builder.current(tl);
    } catch (error) {
      tl.kill();
      throw error;
    }
    entrance.current = tl;
    return () => {
      tl.kill();
      entrance.current = null;
      wasActive.current = false;
    };
  }, []);
  useLayoutEffect(() => {
    const tl = entrance.current;
    if (!tl || isLeaving) return;
    const arriving = !wasActive.current;
    wasActive.current = isActive;
    if (renderContext !== "slide" || prefersReducedMotion()) tl.progress(1).pause();
    else if (!isActive) tl.pause(0);
    else if (clicks === 1 && tl.isActive() && motionMode() === "live") {
      // A press during the entrance hurries what is left of it, beside the beat, with no jump.
      tl.timeScale(Math.max(1, (tl.duration() - tl.time()) / duration.quick));
    } else if (clicks > 0 || (arriving && arrivedByBack())) tl.progress(1).pause();
    else if (arriving) {
      wasActive.current = false;
      tl.pause(0);
      return afterTransition(() => {
        wasActive.current = true;
        tl.timeScale(1).play(0);
      });
    }
  }, [clicks, isActive, isLeaving, renderContext]);
  useTimeline((tl, beat) => {
    if (beatBuilder.current) beatBuilder.current(tl, beat);
    else beat(0);
  });
}
