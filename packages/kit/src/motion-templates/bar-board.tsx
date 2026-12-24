import { buildBeats } from "@react-decks/core";
import { duration, ease, gsap, rise, stagger, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { useMemo, useRef } from "react";
import { resolveLabel } from "../data-templates/resolve-label";
import { requireBuild } from "../data-templates/validate";
import { valueAxis } from "../data-templates/value-axis";
import { defaultAccent, ink, theme } from "../theme/theme";
import styles from "./bar-board.module.css";
import { numberFormat, useNumberLocale } from "./format-number";
import type { Datum, TemplateProps } from "./motion-template-props";
import { useTemplateMotion } from "./use-template-motion";

/** The beats the default build takes: the bars grow, then the emphasis lands. */
const STEPS_BEATS = 2;

/**
 * The indexes of the rows the emphasis accents: the one row `highlight` names, or, without it,
 * every row tied for the lead (rows are sorted, so they come first).
 *
 * @throws {Error} When `highlight` is not a string, names no row, or names more than one.
 */
function accentedRows(rows: readonly Datum[], top: number, highlight: unknown): Set<number> {
  if (highlight !== undefined) {
    const labels = rows.map((row) => row.label);
    return new Set([resolveLabel("bar-board", "highlight", highlight, labels, "row")]);
  }
  return new Set(rows.flatMap((row, index) => (row.value === top ? [index] : [])));
}

/**
 * A ranked board. Its entrance wipes it across and grows the bars one after another, each
 * starting before the last has landed, with its value counting beside it. The emphasis turns the
 * highlighted bar (by default every bar tied for the lead) to the accent and dims the rest; it
 * plays on the next click, or within the entrance when `build` is `"together"`. Bars are lengths
 * on an axis from zero to the tick above the longest, so the picture and the numbers cannot
 * disagree.
 */
export function BarBoard({
  rows,
  source,
  prefix = "",
  suffix = "",
  at = 0,
  accent = defaultAccent(),
  highlight,
  build = "steps",
}: TemplateProps<"bar-board">) {
  if (!Number.isInteger(at) || at < 0)
    throw new Error(`bar-board at must be a nonnegative integer, got ${at}`);
  if (rows.length < 2 || rows.length > 6)
    throw new Error(`bar-board rows must have 2 to 6 rows, got ${JSON.stringify(rows)}`);
  rows.forEach((row, index) => {
    if (!row.label.trim())
      throw new Error(
        `bar-board rows[${index}].label must contain text, got ${JSON.stringify(row.label)}`,
      );
    if (row.label.length > 16)
      throw new Error(
        `bar-board rows[${index}].label must be at most 16 characters, got ${JSON.stringify(row.label)}`,
      );
    if (!Number.isFinite(row.value) || row.value < 0)
      throw new Error(
        `bar-board rows[${index}].value must be a finite number of at least 0, got ${row.value}`,
      );
    const above = rows[index - 1];
    if (above && row.value > above.value)
      throw new Error(
        `bar-board rows must be sorted largest first: rows[${index}] ${JSON.stringify(row.label)} (${row.value}) is larger than ${JSON.stringify(above.label)} (${above.value})`,
      );
  });
  if (!source.trim())
    throw new Error(`bar-board source must contain text, got ${JSON.stringify(source)}`);
  if (source.length > 60)
    throw new Error(
      `bar-board source must be at most 60 characters, got ${JSON.stringify(source)}`,
    );
  for (const [prop, affix] of [
    ["prefix", prefix],
    ["suffix", suffix],
  ] as const)
    if (affix.length > 8)
      throw new Error(
        `bar-board ${prop} must be at most 8 characters, got ${JSON.stringify(affix)}`,
      );
  requireBuild("bar-board", build);
  const top = rows[0]?.value ?? 0;
  if (top === 0)
    throw new Error(
      `bar-board rows need a largest value above 0, got rows[0] ${JSON.stringify(rows[0])}`,
    );
  const accented = accentedRows(rows, top, highlight);
  const beats = buildBeats(build) ?? STEPS_BEATS;
  const emphasisClick = at + beats - 1;
  const { ceiling, ticks, digits } = valueAxis(top);
  const board = useRef<HTMLDivElement>(null);
  const credit = useRef<HTMLParagraphElement>(null);
  const counts = useTween(Object.fromEntries(rows.map((_, index) => [index, 0])));
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const formats = useMemo(() => rows.map((row) => numberFormat(row.value, locale)), [rows, locale]);
  const axisFormat = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }),
    [digits, locale],
  );
  const format = (index: number, value: number) =>
    `${prefix}${formats[index]?.format(value) ?? ""}${suffix}`;
  // The value column is as wide as the longest finished value, so a full-length bar's value
  // stays on the board.
  const widest = rows
    .map((row, index) => format(index, row.value))
    .reduce((longest, next) => (next.length > longest.length ? next : longest));
  const plain = theme().text.muted;
  const parts = (name: string | undefined) =>
    Array.from(board.current?.querySelectorAll(`.${name}`) ?? []);
  const rowParts = (name: string | undefined, lit: boolean) =>
    parts(name).filter((_, index) => accented.has(index) === lit);

  const emphasize = (tl: gsap.core.Timeline) => {
    const start = tl.duration() - (beats === 1 ? duration.base : 0);
    const timing = { immediateRender: false, duration: duration.slow, ease: ease.heavy };
    // Pulse thickness only. Length must keep reporting the same value.
    const lift = 1.06;
    tl.to(
      rowParts(styles.bar, true),
      {
        scaleY: lift,
        duration: duration.base,
        ease: ease.draw,
        repeat: 1,
        yoyo: true,
      },
      start,
    );
    tl.fromTo(
      rowParts(styles.bar, true),
      { backgroundColor: plain },
      { backgroundColor: ink(accent, 3), ...timing },
      start,
    );
    tl.fromTo(
      rowParts(styles.value, true),
      { color: theme().text.primary },
      { color: ink(accent, 3), ...timing },
      start,
    );
    const { data } = theme();
    const textOpacity = Math.max(0.6, Number(data["text-step-back"]));
    for (const [part, opacity] of [
      [styles.bar, Number(data["step-back"])],
      [styles.label, textOpacity],
      [styles.value, textOpacity],
    ] as const) {
      const others = rowParts(part, false);
      if (others.length)
        tl.fromTo(
          others,
          { opacity: 1 },
          { opacity, ...timing, duration: duration.base + stagger },
          start + stagger,
        );
    }
  };

  useTemplateMotion(
    at,
    (tl) => {
      tl.fromTo(
        board.current,
        { "--closed": 1 },
        { "--closed": 0, duration: duration.slow, ease: ease.land },
        0,
      );
      tl.fromTo(
        credit.current,
        { yPercent: rise.clear },
        { yPercent: 0, duration: duration.slow, ease: ease.land },
        duration.base + duration.quick,
      );
      const bars = parts(styles.bar);
      const values = parts(styles.value);
      const labels = parts(styles.label);
      const chase = gsap.parseEase(ease.heavy);
      const spread = Math.min(duration.base, stagger * 2 * (rows.length - 1));
      const growth = { duration: duration.long, ease: ease.heavy };
      rows.forEach((row, index) => {
        const rank = index / (rows.length - 1);
        const start = spread * ((rank + chase(rank)) / 2);
        tl.fromTo(
          labels[index] ?? null,
          { clipPath: "inset(0% 0% 0% 100%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: duration.slow, ease: ease.land },
          start,
        );
        tl.fromTo(
          bars[index] ?? null,
          { width: "0%" },
          { width: `${(row.value / ceiling) * 100}%`, ...growth },
          start,
        );
        tl.fromTo(counts, { [index]: 0 }, { [index]: row.value, ...growth }, start);
        tl.fromTo(
          values[index] ?? null,
          { opacity: 0, clipPath: "inset(120% 0% -20% 0%)" },
          {
            opacity: 1,
            clipPath: "inset(-20% 0% -20% 0%)",
            duration: duration.base,
            ease: ease.heavy,
          },
          start,
        );
      });
      if (beats === 1) emphasize(tl);
    },
    beats === 1 ? [] : [emphasize],
  );

  return (
    <figure className={styles.figure}>
      <div data-deck-part="panel" className={styles.board} ref={board}>
        <ul className={styles.rows}>
          {Array.from(rows.entries(), ([index, row]) => (
            <li
              // Two rows may share a label; the index keeps their keys apart.
              key={`${index}-${row.label}`}
              className={styles.row}
              aria-label={`${row.label}: ${format(index, row.value)}`}
              aria-current={accented.has(index) && clicks >= emphasisClick ? "true" : undefined}
            >
              <span className={styles.label} aria-hidden="true">
                {row.label}
              </span>
              <span className={styles.track} aria-hidden="true">
                <span className={styles.bar} style={{ backgroundColor: plain }} />
                <span className={styles.value}>{format(index, counts[index] ?? 0)}</span>
              </span>
            </li>
          ))}
        </ul>
        <div data-deck-part="rule" className={styles.axis} aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} style={{ left: `${(tick / ceiling) * 100}%` }}>
              {axisFormat.format(tick)}
            </span>
          ))}
        </div>
        <span className={styles.reserve} aria-hidden="true" data-value={widest} />
      </div>
      <figcaption data-deck-part="source" className={styles.source}>
        <p ref={credit}>{source}</p>
      </figcaption>
    </figure>
  );
}
