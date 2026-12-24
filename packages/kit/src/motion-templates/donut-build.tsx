import { duration, ease, type gsap, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { useMemo, useRef } from "react";
import { defaultAccent, ink, theme } from "../theme/theme";
import styles from "./donut-build.module.css";
import { numberFormat, useNumberLocale } from "./format-number";
import type { TemplateProps } from "./motion-template-props";
import { useTemplateMotion } from "./use-template-motion";

/** The gap left between two segments, as a percentage of the ring. */
const GAP = 0.8;

/**
 * A ring that builds one segment per click. The whole ring is the sum of the segments; each
 * click draws the next segment in the accent, returns the one before it to a neutral, and
 * counts the centre up to the running total.
 */
export function DonutBuild({
  segments,
  prefix = "",
  suffix = "",
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"donut-build">) {
  if (!Number.isInteger(at) || at < 0)
    throw new Error(`donut-build at must be a nonnegative integer, got ${at}`);
  if (segments.length < 2 || segments.length > 5)
    throw new Error(
      `donut-build segments must have 2 to 5 segments, got ${JSON.stringify(segments)}`,
    );
  segments.forEach((segment, index) => {
    if (!segment.label.trim())
      throw new Error(
        `donut-build segments[${index}].label must contain text, got ${JSON.stringify(segment.label)}`,
      );
    if (segment.label.length > 16)
      throw new Error(
        `donut-build segments[${index}].label must be at most 16 characters, got ${JSON.stringify(segment.label)}`,
      );
    if (!Number.isFinite(segment.value) || segment.value <= 0)
      throw new Error(
        `donut-build segments[${index}].value must be a finite number above 0, got ${segment.value}`,
      );
  });
  for (const [prop, affix] of [
    ["prefix", prefix],
    ["suffix", suffix],
  ] as const)
    if (affix.length > 8)
      throw new Error(
        `donut-build ${prop} must be at most 8 characters, got ${JSON.stringify(affix)}`,
      );
  const sums = useMemo(
    () =>
      segments.map((_, index) =>
        segments.slice(0, index + 1).reduce((sum, segment) => sum + segment.value, 0),
      ),
    [segments],
  );
  const whole = sums[sums.length - 1] ?? 0;
  const { clicks } = useSlide();
  const current = Math.min(clicks - at, segments.length - 1);
  const dial = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGSVGElement>(null);
  const legend = useRef<HTMLOListElement>(null);
  // How far each segment has drawn, 0 to 1; the centre sums the drawn share of each value.
  const drawn = useTween(Object.fromEntries(segments.map((_, index) => [index, 0])));
  const locale = useNumberLocale();
  const formats = useMemo(
    () => segments.map((segment) => numberFormat(segment.value, locale)),
    [segments, locale],
  );
  // The centre shows every running total in one format: the one with the most decimals.
  const centre = useMemo(() => {
    return sums
      .map((sum) => numberFormat(sum, locale))
      .reduce((best, next) =>
        (next.resolvedOptions().maximumFractionDigits ?? 0) >
        (best.resolvedOptions().maximumFractionDigits ?? 0)
          ? next
          : best,
      );
  }, [sums, locale]);
  // Size the counter for the widest total so a long currency figure stays inside the ring.
  const digits = Math.max(...sums.map((sum) => centre.format(sum).length));
  const counterSize = Math.min(1.85, 12 / (digits + prefix.length + suffix.length));
  const { text } = theme();
  const lit = ink(accent, 3);
  const arcs = () => Array.from(ring.current?.querySelectorAll("circle") ?? []).slice(1);

  const amount = (index: number, value: number) =>
    `${prefix}${formats[index]?.format(value) ?? ""}${suffix}`;
  const sweep = (index: number) => {
    const from = ((sums[index - 1] ?? 0) / whole) * 100;
    const end = ((sums[index] ?? 0) / whole) * 100;
    // A segment narrower than two gaps gives up half its share instead, so it still shows.
    return { from, to: end - Math.min(GAP, (end - from) / 2) };
  };

  const frame = 1 / 60;
  function reveal(index: number) {
    return (tl: gsap.core.Timeline) => {
      const start = index === 0 ? 0 : tl.duration();

      tl.fromTo(
        drawn,
        { [index]: 0 },
        { [index]: 1, duration: duration.long, ease: ease.heavy },
        start,
      );
      const row = legend.current?.children.item(index);
      if (!row) return;
      tl.fromTo(row, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, start + duration.quick);
      tl.fromTo(
        row,
        { x: "-0.6em", clipPath: "inset(-20% 100% -20% -10%)" },
        { x: 0, clipPath: "inset(-20% -10% -20% -10%)", duration: duration.slow, ease: ease.heavy },
        start + duration.quick,
      );
      // The newest segment holds the accent; the one before it steps back to the neutral.
      if (index > 0) {
        tl.fromTo(
          arcs()[index - 1] ?? null,
          { stroke: lit },
          { stroke: text.muted, immediateRender: false, duration: duration.base, ease: ease.heavy },
          start,
        );
        tl.fromTo(
          legend.current?.children.item(index - 1) ?? null,
          { color: text.primary },
          {
            color: text.secondary,
            immediateRender: false,
            duration: duration.slow,
            ease: ease.heavy,
          },
          start,
        );
      }
    };
  }

  useTemplateMotion(
    at,
    (tl) => {
      tl.fromTo(
        dial.current,
        { scale: 0 },
        { scale: 1, duration: duration.slow, ease: ease.heavy },
        0,
      );
      tl.fromTo(dial.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, 0);
      reveal(0)(tl);
    },
    segments.slice(1).map((_, index) => reveal(index + 1)),
  );

  // On Back, the click changes before the slice has wound down. Keep its callout
  // until the leader has retracted, then hand over to the preceding slice.
  const handoff = 0.12;
  const index = segments.findLastIndex((_, i) => (drawn[i] ?? 0) > handoff);
  const active = segments[index];
  const progress = drawn[index] ?? 0;
  const opening = Math.max(0, (progress - handoff) / (1 - handoff));
  const closing = (drawn[index + 1] ?? 0) / handoff;
  const revealLabel = Math.min(1 - closing, 1 - (1 - opening) ** 3);
  const { from, to } = sweep(Math.max(0, index));
  // Start at the tip and ease into the midpoint, clear of the gap at rest.
  const angle = ((from * 2 + (to - from) * progress * (2 - progress)) * Math.PI) / 100;
  const above = -Math.cos(((from + to) * Math.PI) / 100) < 0;
  const x = Math.sin(angle);
  const y = -Math.cos(angle);
  const edge = 50 + x * 49;

  return (
    <figure className={styles.figure}>
      <div data-deck-part="media" className={styles.dial} ref={dial}>
        <svg ref={ring} viewBox="0 0 100 100" aria-hidden="true">
          <circle className={styles.track} cx="50" cy="50" r="40" />
          {Array.from(segments.entries(), ([index, segment]) => (
            <circle
              key={`${index}-${segment.label}`}
              className={styles.arc}
              cx="50"
              cy="50"
              r="40"
              pathLength="100"
              strokeDasharray={`${(sweep(index).to - sweep(index).from) * (drawn[index] ?? 0)} 100`}
              strokeDashoffset={-sweep(index).from}
              style={{ stroke: lit }}
              transform="rotate(-90 50 50)"
            />
          ))}
          {active && (
            <path
              key={index}
              className={styles.leader}
              pathLength="1"
              strokeDasharray="1"
              strokeDashoffset={1 - Math.min(opening, 1 - closing)}
              d={`M${50 + x * 40} ${50 + y * 40} L${edge} ${50 + y * 49} V${above ? -3 : 103}`}
            />
          )}
        </svg>
        {active && (
          <span
            className={styles.callout}
            aria-hidden="true"
            style={{
              clipPath: `inset(-20% ${(1 - revealLabel) * 100}% -20% -10%)`,
              left: `${edge}%`,
              top: above ? "-9%" : "109%",
              translate: `-${edge}% -50%`,
            }}
          >
            {`${active.label} ${amount(index, active.value * progress)}`}
          </span>
        )}
        <p style={{ fontSize: `${counterSize}em` }}>
          {`${prefix}${centre.format(
            segments.reduce((sum, segment, index) => sum + segment.value * (drawn[index] ?? 0), 0),
          )}${suffix}`}
        </p>
      </div>
      <ol data-deck-part="items" className={styles.legend} ref={legend}>
        {Array.from(segments.entries(), ([index, segment]) => {
          // The marker arrives with its arc and fades as the next arc takes over.
          const emphasis = (drawn[index] ?? 0) - (drawn[index + 1] ?? 0);
          return (
            <li
              key={`${index}-${segment.label}`}
              aria-current={index === current ? "true" : undefined}
            >
              <span>{segment.label}</span>
              <span className={styles.value}>
                {amount(index, segment.value * (drawn[index] ?? 0))}
              </span>
              {emphasis > 0 && (
                <span className={styles.marker} aria-hidden="true" style={{ opacity: emphasis }}>
                  ●
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
