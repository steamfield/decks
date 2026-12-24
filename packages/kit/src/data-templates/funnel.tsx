/** A chart that builds a sequence of stages, then emphasizes its weakest conversion. */
import { duration, ease, type gsap, stagger, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, useMemo, useRef } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import styles from "./funnel.module.css";
import { funnelLayout } from "./funnel-layout";
import { addStepBack } from "./step-back";
import { invalid, requireCount, requireText } from "./validate";

function validate({ stages, template }: DataProps<"funnel">) {
  requireCount(template, "stages", stages, 2, 6);
  for (const [index, stage] of stages.entries()) {
    requireText(template, `stages[${index}].label`, stage?.label, 16);
    const { label, value } = stage;
    const prop = `stages[${index}].value (${JSON.stringify(label)})`;
    if (!Number.isFinite(value) || value <= 0)
      invalid(template, prop, "be a finite number above 0", value);
    const previous = stages[index - 1];
    if (previous && value > previous.value)
      invalid(template, prop, `be at most the previous stage's value of ${previous.value}`, value);
  }
}

/**
 * Builds centered stage bars with their retention rates, then accents the weakest step.
 *
 * @throws {Error} When a stage violates the count, label, value, or ordering limits.
 */
export function Funnel(props: DataProps<"funnel">): ReactNode {
  validate(props);
  const tokens = theme().data;
  const { stages, title, source, at = 0, accent = tokens.accent, prefix, suffix } = props;
  const { widths, rates, worst } = useMemo(
    () => funnelLayout(stages.map(({ value }) => value)),
    [stages],
  );
  const frame = useChartFrame();
  const list = useRef<HTMLOListElement>(null);
  const progress = useTween(Object.fromEntries(stages.map((_, index) => [index, 0])));
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const formats = useMemo(
    () => stages.map(({ value }) => numberFormat(value, locale)),
    [stages, locale],
  );
  const rateFormat = useMemo(() => numberFormat(100, locale), [locale]);
  const focusColor = ink(accent, 3);
  const parts = (className: string | undefined) =>
    Array.from(list.current?.querySelectorAll(`.${className}`) ?? []);

  function build(tl: gsap.core.Timeline) {
    addFrameEntrance(tl, frame);
    const last = stages.length - 1;
    // A longer funnel spreads over the same beat, and the bars overlap as they grow.
    const captions = parts(styles.rate);
    const rows = Array.from(list.current?.children ?? []);
    const spread = stagger * 2;
    stages.forEach((_, index) => {
      const rank = index / last;
      const begin = spread * rank * (2 - rank);
      tl.fromTo(
        rows[index] ?? null,
        { yPercent: index ? -50 : 0, clipPath: "inset(50% 0% 50% 0%)" },
        {
          yPercent: 0,
          clipPath: "inset(-50% -10% -50% -10%)",
          duration: duration.slow,
          ease: ease.land,
        },
        begin,
      );
      tl.fromTo(
        progress,
        { [index]: 0 },
        { [index]: 1, duration: duration.long, ease: ease.heavy },
        begin,
      );
      const rate = captions[index - 1];
      if (rate) {
        // Both stages have landed by the time their comparison appears.
        tl.fromTo(
          rate,
          { autoAlpha: 0, clipPath: "inset(50% 0% 50% 0%)" },
          {
            autoAlpha: 1,
            clipPath: "inset(-10% 0% -10% 0%)",
            duration: duration.quick + stagger,
            ease: ease.draw,
          },
          begin + duration.long,
        );
      }
    });
  }

  function focus(tl: gsap.core.Timeline) {
    const start = tl.duration();
    const timing = { duration: duration.slow, ease: ease.heavy, immediateRender: false };
    const marks = parts(styles.mark);
    const captions = parts(styles.rate);
    tl.fromTo(
      marks[worst] ?? null,
      { backgroundColor: tokens.mark },
      { backgroundColor: focusColor, ...timing },
      start,
    );
    tl.fromTo(
      captions[worst - 1] ?? null,
      { color: tokens.label, fontWeight: tokens["label-weight"] },
      { color: focusColor, fontWeight: tokens["value-weight"], ...timing },
      start,
    );
    addStepBack(
      tl,
      {
        marks: marks.filter((_, index) => index !== worst),
        texts: [
          ...parts(styles.label).filter((_, index) => index !== worst),
          ...parts(styles.value).filter((_, index) => index !== worst),
          ...captions.filter((_, index) => index !== worst - 1),
        ],
      },
      start,
      timing,
    );
  }

  useTemplateMotion(at, build, [focus]);

  return (
    <ChartFrame
      template="funnel"
      frame={frame}
      title={title}
      label={`Funnel chart, ${stages.length} stages`}
      source={source}
      hidden={clicks < at}
    >
      <ol className={styles.stages} ref={list}>
        {Array.from(stages.entries(), ([index, { label, value }]) => {
          const grown = progress[index] ?? 0;
          const formatter = formats[index] ?? rateFormat;
          const affixes = { prefix, suffix };
          const finalValue = formatValue(value, formatter, affixes);
          const visibility = grown === 0 ? "hidden" : undefined;
          const previous = stages[index - 1];
          const stepRate = rates[index - 1];
          const rate =
            stepRate === undefined ? undefined : formatValue(stepRate, rateFormat, { suffix: "%" });
          return (
            <li className={styles.stage} key={`${index}-${label}`}>
              <span className={styles.label} aria-hidden="true" style={{ visibility }}>
                {label}
              </span>
              <span className={styles.track}>
                <span
                  className={styles.mark}
                  role="img"
                  aria-label={`${label}: ${finalValue}${previous && rate !== undefined ? `, ${rate} of ${previous.label}` : ""}`}
                  aria-current={index === worst && clicks > at ? "true" : undefined}
                  style={{ width: `${(widths[index] ?? 0) * grown}%` }}
                />
                {rate !== undefined && (
                  <span className={styles.rate} aria-hidden="true">
                    {rate}
                  </span>
                )}
              </span>
              <span className={styles.value} aria-hidden="true" data-value={finalValue}>
                <span style={{ visibility }}>{formatValue(value * grown, formatter, affixes)}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </ChartFrame>
  );
}
