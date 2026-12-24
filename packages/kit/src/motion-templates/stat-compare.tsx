import { duration, ease, useTween } from "@react-decks/motion";
import { useMemo, useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import { arrive } from "./arrive";
import { numberFormat, useNumberLocale } from "./format-number";
import type { TemplateProps } from "./motion-template-props";
import { slidePlane } from "./slide-plane";
import styles from "./stat-compare.module.css";
import { useTemplateMotion } from "./use-template-motion";

export function StatCompare({
  from,
  to,
  label,
  suffix = "",
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"stat-compare">) {
  if (!Number.isInteger(at) || at < 0)
    throw new Error(`stat-compare at must be a nonnegative integer, got ${at}`);
  if (!label.trim())
    throw new Error(`stat-compare label must contain text, got ${JSON.stringify(label)}`);
  if (!Number.isFinite(from)) throw new Error(`stat-compare from must be finite, got ${from}`);
  if (!Number.isFinite(to)) throw new Error(`stat-compare to must be finite, got ${to}`);
  const figure = useRef<HTMLElement>(null);
  const arrow = useRef<SVGPolylineElement>(null);
  const tip = useRef<SVGPolylineElement>(null);
  const destination = useRef<HTMLHeadingElement>(null);
  const change = useRef<HTMLElement>(null);
  const count = useTween({ progress: 0 });
  const value = count.progress === 1 ? to : from + (to - from) * count.progress;
  const locale = useNumberLocale();
  const formatter = useMemo(() => numberFormat(to, locale), [to, locale]);
  const baseline = useMemo(() => numberFormat(from, locale).format(from), [from, locale]);
  const delta = to - from;
  const signed = useMemo(() => numberFormat(delta, locale, true).format(delta), [delta, locale]);
  const format = (n: number) => formatter.format(n) + suffix;
  const layout = (
    <figure
      className={styles.figure}
      ref={figure}
      style={{
        color: ink(accent, 3),
        "--chars": Math.max(baseline.length + suffix.length, format(to).length),
      }}
    >
      <div className={styles.row}>
        <h2 data-deck-part="before">
          {baseline}
          {suffix}
        </h2>
        <svg
          data-deck-part="mark"
          viewBox="0 0 100 50"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
        >
          <polyline ref={arrow} points="2,25 96,25" />
          <polyline ref={tip} points="75,4 96,25 75,46" />
        </svg>
        <h2 data-deck-part="value" ref={destination} aria-label={format(to)}>
          <span aria-hidden="true">{format(value)}</span>
        </h2>
        <strong data-deck-part="delta" ref={change}>
          {signed}
          {suffix === "%" ? " pp" : suffix}
        </strong>
      </div>
      <figcaption data-deck-part="support" className="od-body">
        {label}
      </figcaption>
    </figure>
  );
  useTemplateMotion(at, (tl) => {
    const card = figure.current;
    if (!card) return;
    const frame = 1 / 60;
    tl.fromTo(card, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, 0);
    slidePlane(tl, card, 0);
    slidePlane(tl, card, duration.quick, "--plane-2");
    arrive(tl, card, 0);
    arrive(tl, card, duration.quick, "--deck-arrive-late");
    tl.fromTo(
      card.querySelector("h2"),
      { clipPath: "inset(-20% -10% 120% -10%)", yPercent: 35 },
      {
        clipPath: "inset(-20% -10% -20% -10%)",
        yPercent: 0,
        duration: duration.slow,
        ease: ease.land,
      },
      0,
    );
    tl.fromTo(
      arrow.current,
      { drawSVG: "0%" },
      { drawSVG: "100%", duration: duration.slow, ease: ease.land },
      duration.quick,
    );
    tl.fromTo(
      tip.current,
      { drawSVG: "0%" },
      { drawSVG: "100%", duration: duration.base, ease: ease.draw },
      duration.base,
    );
    tl.fromTo(
      destination.current,
      { x: "-0.55em", clipPath: "inset(-20% 100% -20% -10%)" },
      { x: 0, clipPath: "inset(-20% -10% -20% -10%)", duration: duration.slow, ease: ease.land },
      duration.base,
    );
    tl.fromTo(
      count,
      { progress: 0 },
      { progress: 1, duration: duration.long, ease: ease.heavy },
      duration.base,
    );
    tl.fromTo(
      card.querySelector("figcaption"),
      { clipPath: "inset(-20% -10% 120% -10%)", yPercent: 35 },
      {
        clipPath: "inset(-20% -10% -20% -10%)",
        yPercent: 0,
        duration: duration.slow,
        ease: ease.land,
      },
      duration.quick,
    );
    tl.fromTo(
      change.current,
      { clipPath: "inset(-20% -10% 120% -10%)", yPercent: 35 },
      {
        clipPath: "inset(-20% -10% -20% -10%)",
        yPercent: 0,
        duration: duration.slow,
        ease: ease.land,
      },
      duration.slow,
    );
  });
  return layout;
}
