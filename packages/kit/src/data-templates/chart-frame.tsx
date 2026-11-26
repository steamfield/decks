/**
 * The frame every data template sits in: a surface panel with the
 * finding as its heading and the source line under it, and the entrance that brings both in.
 */
import { duration, ease, type gsap, rise } from "@react-decks/motion";
import { type ReactNode, type RefObject, useId, useRef } from "react";
import styles from "./chart-frame.module.css";

/** The frame's animated parts, made by `useChartFrame` and read by `addFrameEntrance`. */
export interface ChartFrameParts {
  readonly panel: RefObject<HTMLDivElement | null>;
  readonly credit: RefObject<HTMLParagraphElement | null>;
}

/** The refs a template passes to both `ChartFrame` and `addFrameEntrance`. */
export function useChartFrame(): ChartFrameParts {
  const panel = useRef<HTMLDivElement>(null);
  const credit = useRef<HTMLParagraphElement>(null);
  return { panel, credit };
}

/** The panel and source line around a template's chart. */
export function ChartFrame({
  frame,
  title,
  label,
  source,
  hidden,
  children,
}: {
  frame: ChartFrameParts;
  /** The finding, as the panel's heading; `DataTemplate` validates it. */
  title?: string;
  /** The accessible name when the chart has no visible title. */
  label?: string;
  /** The credit under the chart; `DataTemplate` validates it. */
  source: string;
  /** Whether the chart is waiting for its entrance click. */
  hidden: boolean;
  children: ReactNode;
}): ReactNode {
  const titleId = useId();
  return (
    <figure
      // The kit stylesheet frames a slide around this class (styles/data-template-frame.css).
      className={`od-data-template ${styles.figure}`}
      aria-labelledby={title === undefined ? undefined : titleId}
      aria-label={title === undefined ? label : undefined}
      aria-hidden={hidden}
    >
      <div className={styles.panel} ref={frame.panel}>
        {title === undefined ? null : (
          <p className={styles.title} id={titleId} aria-hidden="true">
            {title}
          </p>
        )}
        {children}
      </div>
      <figcaption className={styles.source}>
        <p ref={frame.credit}>{source}</p>
      </figcaption>
    </figure>
  );
}

/**
 * Adds the frame's entrance at the start of a template's first beat: the panel wipes across
 * and the source line rises.
 *
 * @returns The time, in seconds on `tl`, from which the wipe has uncovered the panel; marks
 *   start here so nothing grows behind its edge.
 */
export function addFrameEntrance(tl: gsap.core.Timeline, frame: ChartFrameParts): number {
  tl.fromTo(
    frame.panel.current,
    { clipPath: "inset(0% 100% 0% 0%)" },
    { clipPath: "inset(0% 0% 0% 0%)", duration: duration.base, ease: ease.slam },
    0,
  );
  tl.fromTo(
    frame.credit.current,
    { yPercent: rise.clear },
    { yPercent: 0, duration: duration.slow, ease: ease.snap },
    duration.quick,
  );
  return duration.base;
}
