/**
 * A line trend's note: the caption over the plot, the leader that drops from it to its point,
 * and the tween that brings both in on the emphasis beat. The leader's length depends on where
 * the caption lands, so it is measured after layout and again whenever either box resizes.
 */
import { duration, ease, type gsap, rise } from "@react-decks/motion";
import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import type { PlotPoint } from "./line-compare-layout";
// The note shares the line trend's stylesheet with the endpoint dot it can sit on.
import styles from "./line-trend.module.css";

/** A caption that passes two thirds of the way across hangs to the left of its point. */
const HANG_LEFT_FROM = 200 / 3;

/** The note's elements, made by `useLineNote` and read by its parts and its tween. */
export interface LineNoteParts {
  /** The plot-sized box the marker sits in; the template renders it. */
  readonly plot: RefObject<HTMLDivElement | null>;
  readonly caption: RefObject<HTMLDivElement | null>;
  readonly marker: RefObject<HTMLDivElement | null>;
  readonly text: RefObject<HTMLSpanElement | null>;
  /** The leader's length in plot pixels, from the point up to the caption. */
  readonly leaderHeight: number;
}

/** Makes the note's refs and keeps the leader as long as the gap from `anchor` to the caption. */
export function useLineNote(anchor: PlotPoint | undefined): LineNoteParts {
  const plot = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const [leaderHeight, setLeaderHeight] = useState(0);

  useLayoutEffect(() => {
    const box = plot.current;
    const above = caption.current;
    if (!box || !above || !anchor) return;
    const measure = () => {
      const bounds = box.getBoundingClientRect();
      if (!bounds.height) return;
      const headroom = bounds.top - above.getBoundingClientRect().bottom;
      // Both boxes are measured on the scaled slide. Convert the span back to plot pixels.
      setLeaderHeight(box.clientHeight * (headroom / bounds.height + anchor.top / 100));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(above);
    return () => observer.disconnect();
  }, [anchor]);

  return { plot, caption, marker, text, leaderHeight };
}

/** The note's text over the plot, starting at its point or ending there past two thirds. */
export function NoteCaption({
  parts,
  anchor,
  children,
}: {
  parts: LineNoteParts;
  anchor: PlotPoint;
  children: string;
}): ReactNode {
  const onLeft = anchor.left >= HANG_LEFT_FROM;
  return (
    <div
      className={onLeft ? styles.noteBefore : undefined}
      style={{
        paddingLeft: onLeft ? undefined : `${anchor.left}%`,
        paddingRight: onLeft ? `${100 - anchor.left}%` : undefined,
      }}
    >
      <div className={styles.caption} ref={parts.caption}>
        <span className={styles.note} ref={parts.text}>
          {children}
        </span>
      </div>
    </div>
  );
}

/** The leader at the note's point, with a dot unless the point already has one. */
export function NoteMarker({
  parts,
  anchor,
  dot,
}: {
  parts: LineNoteParts;
  anchor: PlotPoint;
  dot: boolean;
}): ReactNode {
  return (
    <div
      className={styles.annotation}
      ref={parts.marker}
      style={{ left: `${anchor.left}%`, top: `${anchor.top}%` }}
    >
      <span className={styles.leader} style={{ height: parts.leaderHeight }} />
      {dot && <span className={styles.dot} />}
    </div>
  );
}

/** Brings the leader in and raises the caption at `at`; seeking before `at` hides both. */
export function addNoteEntrance(tl: gsap.core.Timeline, parts: LineNoteParts, at: number): void {
  const appear = { autoAlpha: 1, duration: duration.base, ease: ease.heavy };
  tl.fromTo(parts.marker.current, { autoAlpha: 0 }, appear, at);
  tl.fromTo(
    parts.text.current,
    { autoAlpha: 0, yPercent: rise.clear },
    { ...appear, yPercent: 0 },
    at,
  );
}
