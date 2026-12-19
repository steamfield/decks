import { duration, ease, useTween } from "@react-decks/motion";
import { useMemo, useRef } from "react";
import { ink } from "../theme/theme";
import { numberFormat, useNumberLocale } from "./format-number";
import type { TemplateProps } from "./motion-template-props";
import styles from "./stat-burst.module.css";
import { useTemplateMotion } from "./use-template-motion";

/** A labelled count with a ring that traces its progress. */
export function StatBurst({
  value,
  label,
  prefix = "",
  suffix = "",
  at = 0,
  accent = "cyan",
}: TemplateProps<"stat-burst"> & { readonly prefix?: string }) {
  if (!Number.isInteger(at) || at < 0)
    throw new Error(`stat-burst at must be a nonnegative integer, got ${at}`);
  if (!label.trim())
    throw new Error(`stat-burst label must contain text, got ${JSON.stringify(label)}`);
  if (!Number.isFinite(value)) throw new Error(`stat-burst value must be finite, got ${value}`);
  const figure = useRef<HTMLElement>(null);
  const ring = useRef<SVGCircleElement>(null);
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
  const layout = (
    <figure className={styles.figure} ref={figure} style={{ color: ink(accent, 3) }}>
      <div className={styles.dial}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle
            ref={ring}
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
          aria-label={prefix + formatter.format(value) + suffix}
          data-value={prefix + widest + suffix}
        >
          <span className={styles.reading} aria-hidden="true">
            <span>{prefix}</span>
            <span>{formatter.format(count.progress * value)}</span>
            <span>{suffix}</span>
          </span>
        </h2>
      </div>
      <figcaption className="od-body">{label}</figcaption>
    </figure>
  );
  useTemplateMotion(at, (tl) => {
    tl.fromTo(
      figure.current,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: duration.quick, ease: ease.snap },
      0,
    );
    tl.fromTo(count, { progress: 0 }, { progress: 1, duration: duration.slow, ease: ease.snap }, 0);
    tl.fromTo(
      ring.current,
      { drawSVG: "0%" },
      { drawSVG: "100%", duration: duration.slow, ease: ease.snap },
      0,
    );
  });
  return layout;
}
