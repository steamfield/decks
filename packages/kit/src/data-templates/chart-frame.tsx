/**
 * The frame every data template sits in: a surface panel with the finding as its heading and
 * the source line under it, the entrance that brings both in, and the swap that replaces the
 * heading with a takeaway when the chart's emphasis lands.
 */
import { duration, ease, type gsap, rise } from "@react-decks/motion";
import { type ReactNode, type RefObject, useId, useRef } from "react";
import { theme } from "../theme/theme";
import styles from "./chart-frame.module.css";

/** The frame's animated parts, made by `useChartFrame` and read by `addFrameEntrance`. */
export interface ChartFrameParts {
  readonly panel: RefObject<HTMLDivElement | null>;
  readonly credit: RefObject<HTMLParagraphElement | null>;
  readonly heading: RefObject<HTMLParagraphElement | null>;
  readonly takeaway: RefObject<HTMLParagraphElement | null>;
}

/** The refs a template passes to both `ChartFrame` and `addFrameEntrance`. */
export function useChartFrame(): ChartFrameParts {
  const panel = useRef<HTMLDivElement>(null);
  const credit = useRef<HTMLParagraphElement>(null);
  const heading = useRef<HTMLParagraphElement>(null);
  const takeaway = useRef<HTMLParagraphElement>(null);
  return { panel, credit, heading, takeaway };
}

/**
 * The panel and source line around a template's chart. The title and the takeaway share one
 * cell, so the panel is as tall as the taller of the two at every click and the plot under them
 * never moves when the heading swaps.
 */
export function ChartFrame({
  frame,
  title,
  takeaway,
  takeawayShown = false,
  label,
  source,
  hidden,
  children,
}: {
  frame: ChartFrameParts;
  /** The finding, as the panel's heading; `DataTemplate` validates it. */
  title?: string;
  /** The heading `addTakeawaySwap` brings in on the emphasis beat; `DataTemplate` validates it. */
  takeaway?: string;
  /** Whether the click has reached the takeaway, which then names the figure. */
  takeawayShown?: boolean;
  /** The accessible name when the chart has no visible title. */
  label?: string;
  /** The credit under the chart; `DataTemplate` validates it. */
  source: string;
  /** Whether the chart is waiting for its entrance click. */
  hidden: boolean;
  children: ReactNode;
}): ReactNode {
  const titleId = useId();
  const takeawayId = useId();
  const named = takeaway !== undefined && takeawayShown ? takeawayId : title && titleId;
  return (
    <figure
      // The kit stylesheet frames a slide around this class (styles/data-template-frame.css).
      className={`od-data-template ${styles.figure}`}
      aria-labelledby={named || undefined}
      aria-label={named ? undefined : label}
      aria-hidden={hidden}
    >
      <div className={styles.panel} ref={frame.panel}>
        {title === undefined && takeaway === undefined ? null : (
          <div className={styles.heading}>
            {title === undefined ? null : (
              <p className={styles.title} id={titleId} ref={frame.heading} aria-hidden="true">
                {title}
              </p>
            )}
            {takeaway === undefined ? null : (
              <p
                className={styles.title}
                id={takeawayId}
                ref={frame.takeaway}
                aria-hidden="true"
                // Hidden until the swap; the timeline owns opacity from the emphasis beat on.
                style={{ opacity: 0 }}
              >
                {takeaway}
              </p>
            )}
          </div>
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
 * Keep the axes stationary while the heading rises and the first marks start.
 *
 * @returns The time in seconds on `tl` for marks that follow the heading.
 */
export function addFrameEntrance(tl: gsap.core.Timeline, frame: ChartFrameParts): number {
  // Only click timelines have beat zero. Their charts must disappear on Back before `at`,
  // while an arrival keeps the incoming panel visible.
  const opacity =
    tl.labels.beat0 === undefined ? Math.max(0.6, Number(theme().data["text-step-back"])) : 0;
  tl.fromTo(
    frame.panel.current,
    { opacity },
    { opacity: 1, duration: duration.base, ease: ease.heavy },
    0,
  );
  if (frame.heading.current)
    tl.fromTo(
      frame.heading.current,
      { yPercent: rise.clear },
      { yPercent: 0, duration: duration.slow, ease: ease.land },
      0,
    );
  tl.fromTo(
    frame.credit.current,
    { yPercent: rise.clear },
    { yPercent: 0, duration: duration.slow, ease: ease.land },
    duration.quick,
  );
  return duration.quick;
}

/**
 * Adds the heading swap at `at` on a template's emphasis beat: the title lifts out and the
 * takeaway rises, in the same cell. Both tweens wait for the playhead, so seeking back before
 * `at` (Back, a jump, a reload) shows the title again. Does nothing without a takeaway.
 */
export function addTakeawaySwap(tl: gsap.core.Timeline, frame: ChartFrameParts, at: number): void {
  if (!frame.takeaway.current) return;
  const exit = frame.heading.current ? duration.base : 0;
  if (frame.heading.current)
    tl.fromTo(
      frame.heading.current,
      { opacity: 1, yPercent: 0 },
      {
        opacity: 0,
        yPercent: -rise.clear,
        duration: exit,
        ease: ease.draw,
        immediateRender: false,
      },
      at,
    );
  tl.fromTo(
    frame.takeaway.current,
    { opacity: 0, yPercent: rise.clear },
    { opacity: 1, yPercent: 0, duration: duration.base, ease: ease.heavy, immediateRender: false },
    at + exit,
  );
}
