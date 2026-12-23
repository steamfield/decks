/**
 * The marks a line trend's comparison draws from its layout: dots at both points, the accented
 * segment or the bracket, the labels and their leaders. The template's timeline brings the
 * group in on the emphasis beat through `addCompareEmphasis`.
 */
import { duration, ease, type gsap, stagger } from "@react-decks/motion";
import type { ReactNode, RefObject } from "react";
import styles from "./line-compare.module.css";
import type { ColumnLabel, CompareLayout, HungLabel } from "./line-compare-layout";

/** The stroke width of the accented segment: the focus stroke the plain emphasis widens to. */
const SEGMENT_WIDTH = "0.18em";

/** The gap column lists the upper label, the gap, then the lower label. */
const COLUMN_KEYS = ["upper", "gap", "lower"];

const alignClass = { start: styles.start, middle: styles.middle, end: styles.end };

function Hung({ label, difference }: { label: HungLabel; difference: boolean }): ReactNode {
  return (
    <span
      className={`${styles.label} ${styles[label.side]} ${alignClass[label.align]} ${difference ? styles.difference : ""}`}
      style={{ left: `${label.left}%`, top: `${label.top}%` }}
    >
      {label.text}
    </span>
  );
}

/** A vertical rule from a hung label that moved clear of its neighbour back to its dot. */
function HungLeader({ label }: { label: HungLabel }): ReactNode {
  if (label.anchor === undefined) return null;
  return (
    <span
      className={styles.hungLeader}
      style={{
        left: `${label.left}%`,
        top: `${Math.min(label.anchor, label.top)}%`,
        height: `${Math.abs(label.top - label.anchor)}%`,
      }}
    />
  );
}

function Leader({ label }: { label: ColumnLabel }): ReactNode {
  const above = label.anchor <= label.top;
  return (
    <span
      className={`${styles.leader} ${above ? styles.fromAbove : styles.fromBelow}`}
      style={{
        top: `${Math.min(label.anchor, label.top)}%`,
        height: `${Math.abs(label.top - label.anchor)}%`,
      }}
    />
  );
}

function GapColumn({ layout }: { layout: Extract<CompareLayout, { kind: "gap" }> }): ReactNode {
  const [, gap] = layout.labels;
  return (
    <div
      className={`${styles.column} ${layout.inward === "left" ? styles.inwardLeft : styles.inwardRight}`}
      style={{ left: `${layout.left}%` }}
    >
      {layout.bracket && (
        <span
          className={styles.bracket}
          style={{
            top: `${layout.bracket.top}%`,
            height: `${layout.bracket.bottom - layout.bracket.top}%`,
          }}
        />
      )}
      {layout.labels.map((label, index) =>
        label.leader ? <Leader key={COLUMN_KEYS[index]} label={label} /> : null,
      )}
      {layout.labels.map((label, index) => (
        <span
          // At the last x both point labels can read the same value, so keys follow the order.
          key={COLUMN_KEYS[index]}
          className={`${styles.label} ${styles.columnLabel} ${label === gap ? styles.difference : ""}`}
          style={{ top: `${label.top}%` }}
        >
          {label.text}
        </span>
      ))}
    </div>
  );
}

/**
 * The comparison over a line trend's plot, as one image named for both points and the
 * difference. Hidden from assistive tech until `shown`.
 */
export function LineCompare({
  layout,
  group,
  accent,
  shown,
}: {
  layout: CompareLayout;
  /** The element `addCompareEmphasis` fades in. */
  group: RefObject<HTMLDivElement | null>;
  /** The colour of the dots, the segment or bracket and the difference. */
  accent: string;
  /** Whether the click has reached the emphasis beat. */
  shown: boolean;
}): ReactNode {
  return (
    <div
      className={styles.compare}
      ref={group}
      role="img"
      aria-label={layout.name}
      aria-hidden={!shown || undefined}
      style={{ color: accent }}
    >
      {layout.kind === "change" && (
        <svg
          className={styles.segment}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={layout.segment} style={{ strokeWidth: SEGMENT_WIDTH }} />
        </svg>
      )}
      {layout.dots.map(({ left, top }, index) => (
        <span
          // Two series can meet at one point, so the dots are keyed by order, not position.
          key={index === 0 ? "from" : "to"}
          className={styles.dot}
          style={{ left: `${left}%`, top: `${top}%` }}
        />
      ))}
      {layout.kind === "change" &&
        layout.labels.map((label) => <HungLeader key={`leader-${label.text}`} label={label} />)}
      {layout.kind === "change" ? (
        layout.labels.map((label, index) => (
          // The layout lists the from label, the to label, then the difference.
          <Hung key={label.text} label={label} difference={index === 2} />
        ))
      ) : (
        <GapColumn layout={layout} />
      )}
    </div>
  );
}

/**
 * Opens the point labels, then the difference, at `at` on the emphasis beat. Built with `fromTo`, so seeking before
 * `at` hides it again.
 */
export function addCompareEmphasis(
  tl: gsap.core.Timeline,
  group: RefObject<HTMLDivElement | null>,
  at: number,
): void {
  tl.fromTo(
    group.current,
    { autoAlpha: 0 },
    { autoAlpha: 1, duration: duration.base, ease: ease.heavy },
    at,
  );
  for (const label of group.current?.querySelectorAll(`.${styles.label}`) ?? []) {
    tl.fromTo(
      label,
      { clipPath: "inset(50% 0% 50% 0%)" },
      { clipPath: "inset(-10% -10% -10% -10%)", duration: duration.base, ease: ease.heavy },
      at + (label.classList.contains(styles.difference ?? "") ? stagger * 2 : stagger),
    );
  }
}
