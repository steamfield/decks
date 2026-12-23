/**
 * Lines drawn across a plot: an SVG stretched over the plot box, so a path written in a 0 to
 * 100 square lands on marks placed in percent. A stretched
 * stroke cannot be drawn with a dash offset (the dash paints at the wrong length), so a line
 * is revealed by uncovering it left to right.
 */
import type { ReactNode, RefObject } from "react";
import styles from "./plot-lines.module.css";

/**
 * One wipeable layer of lines over a plot. Give each line that arrives on its own beat its own
 * layer.
 */
export function PlotLines({
  wipe,
  children,
}: {
  /** The element a timeline uncovers, through `--line-wipe` from 0 to 1 or its clip. */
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
