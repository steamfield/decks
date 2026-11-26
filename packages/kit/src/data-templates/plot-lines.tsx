/**
 * Lines drawn across a plot: an SVG stretched over the plot box, so a path written in a 0 to
 * 100 square lands on marks placed in percent, and the wipe that draws it in. A stretched
 * stroke cannot be drawn with a dash offset (the dash paints at the wrong length), so a line
 * is revealed by uncovering it left to right.
 */
import { duration, ease, type gsap } from "@react-decks/motion";
import type { ReactNode, RefObject } from "react";
import styles from "./plot-lines.module.css";

/** How far the uncovered region reaches past the plot, so strokes on its edge are not cut. */
const BLEED = "-1em";
const COVERED = `inset(${BLEED} 100% ${BLEED} ${BLEED})`;
const UNCOVERED = `inset(${BLEED} ${BLEED} ${BLEED} ${BLEED})`;

/**
 * One wipeable layer of lines over a plot. Give each line that arrives on its own beat its own
 * layer.
 */
export function PlotLines({
  wipe,
  children,
}: {
  /** The element `addLineWipe` uncovers. */
  wipe: RefObject<HTMLDivElement | null>;
  /** SVG paths and lines in a 0 to 100 square, y running down; stroke set by the template. */
  children: ReactNode;
}): ReactNode {
  return (
    <div className={styles.wipe} ref={wipe} aria-hidden="true">
      <svg className={styles.lines} viewBox="0 0 100 100" preserveAspectRatio="none">
        <title>Chart lines</title>
        {children}
      </svg>
    </div>
  );
}

/**
 * Draws a layer of lines in from left to right.
 *
 * @param start - When the wipe starts, in seconds on `tl`.
 * @returns When the wipe ends, in seconds on `tl`; end labels arrive then.
 */
export function addLineWipe(
  tl: gsap.core.Timeline,
  wipe: RefObject<HTMLDivElement | null>,
  start: number,
): number {
  tl.fromTo(
    wipe.current,
    { clipPath: COVERED },
    { clipPath: UNCOVERED, duration: duration.slow, ease: ease.snap },
    start,
  );
  return start + duration.slow;
}
