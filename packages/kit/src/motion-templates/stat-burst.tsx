import { duration, ease, stagger, useTween } from "@react-decks/motion";
import { useMemo, useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import { arrive } from "./arrive";
import { numberFormat, useNumberLocale } from "./format-number";
import type { TemplateProps } from "./motion-template-props";
import { slidePlane } from "./slide-plane";
import styles from "./stat-burst.module.css";
import { useTemplateMotion } from "./use-template-motion";

/** A labelled count with a ring that traces its progress. */
export function StatBurst({
  value,
  label,
  prefix = "",
  suffix = "",
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"stat-burst">) {
  if (!Number.isInteger(at) || at < 0)
    throw new Error(`stat-burst at must be a nonnegative integer, got ${at}`);
  if (!label.trim())
    throw new Error(`stat-burst label must contain text, got ${JSON.stringify(label)}`);
  if (!Number.isFinite(value)) throw new Error(`stat-burst value must be finite, got ${value}`);
  const figure = useRef<HTMLElement>(null);
  const digits = useRef<HTMLSpanElement>(null);
  const reading = useRef<HTMLHeadingElement>(null);
  const caption = useRef<HTMLElement>(null);
  const count = useTween({ progress: 0 });
  const locale = useNumberLocale();
  const formatter = useMemo(() => numberFormat(value, locale), [value, locale]);
  // A count can pass through 3.99E-4 on the way to 4E-4.
  const widest = useMemo(() => {
    const { notation, maximumFractionDigits } = formatter.resolvedOptions();
    return new Intl.NumberFormat(locale, {
      notation,
      minimumFractionDigits: maximumFractionDigits,
      maximumFractionDigits,
    }).format(value);
  }, [formatter, locale, value]);
  const percent = suffix === "%" && value >= 0 && value <= 100;
  const amount = count.progress * value;
  const layout = (
    <figure
      className={styles.figure}
      ref={figure}
      style={{ color: ink(accent, 3), "--chars": (prefix + widest + suffix).length }}
    >
      <div data-deck-part="mark" className={styles.dial}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {percent && (
            <path
              d="M50 2a48 48 0 1 1 0 96a48 48 0 1 1 0 -96"
              stroke="var(--od-border-axis)"
              strokeWidth="1.5"
              fill="none"
            />
          )}
          <circle
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - (percent ? amount / 100 : count.progress)}
            cx="50"
            cy="50"
            r="48"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            transform="rotate(-90 50 50)"
          />
        </svg>
        <h2
          data-deck-part="value"
          ref={reading}
          aria-label={prefix + formatter.format(value) + suffix}
          data-value={prefix + widest + suffix}
        >
          <span className={styles.reading} aria-hidden="true">
            <span>{prefix}</span>
            <span ref={digits}>{formatter.format(amount)}</span>
            <span>{suffix}</span>
          </span>
        </h2>
      </div>
      <figcaption data-deck-part="support" ref={caption} className="od-body">
        {label}
      </figcaption>
    </figure>
  );
  useTemplateMotion(at, (tl) => {
    const openingScale = 0.76;
    slidePlane(tl, figure.current, 0);
    arrive(tl, figure.current, 0);
    tl.fromTo(
      figure.current,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: duration.base, ease: ease.heavy },
      0,
    );
    tl.fromTo(
      digits.current,
      { scale: openingScale },
      { scale: 1, duration: duration.slow, ease: ease.land },
      0,
    );
    tl.fromTo(
      reading.current,
      { clipPath: "inset(50% -10% 50% -10%)" },
      { clipPath: "inset(-20% -10% -20% -10%)", duration: duration.base, ease: ease.heavy },
      0,
    );
    tl.fromTo(
      caption.current,
      { clipPath: "inset(0% 0% 100% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: duration.slow, ease: ease.land },
      stagger,
    );
    tl.fromTo(
      count,
      { progress: 0 },
      { progress: 1, duration: duration.long, ease: ease.heavy },
      0,
    );
  });
  return layout;
}
