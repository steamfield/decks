/** A task schedule that builds in time order, then shows today and the task to watch. */
import { duration, ease, stagger } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, useRef } from "react";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { shownLabels } from "./axis-labels";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import styles from "./gantt.module.css";
import { PlotLines } from "./plot-lines";
import { addStepBack } from "./step-back";
import { invalid, requireAmount, requireCount, requireIndex, requireText } from "./validate";

function validate({ ticks, tasks, today, focus = 0 }: DataProps<"gantt">): void {
  const name = "gantt";
  requireCount(name, "ticks", ticks, 2, 12);
  for (const [index, label] of ticks.entries()) requireText(name, `ticks[${index}]`, label, 6);
  requireCount(name, "tasks", tasks, 2, 7);
  for (const [index, task] of tasks.entries()) {
    const prop = `tasks[${index}]`;
    if (!task || typeof task !== "object")
      invalid(name, prop, "be a task with a label, start and end", task);
    requireText(name, `${prop}.label`, task.label, 18);
    const { start, end } = task;
    requireAmount(name, `${prop}.start`, start);
    if (start >= ticks.length) invalid(name, `${prop}.start`, `be below ${ticks.length}`, start);
    if (!Number.isFinite(end) || end <= start || end > ticks.length)
      invalid(
        name,
        `${prop}.end`,
        `be a finite number above ${start} and at most ${ticks.length}`,
        end,
      );
  }
  if (today !== undefined) {
    requireAmount(name, "today", today);
    if (today > ticks.length) invalid(name, "today", `be at most ${ticks.length}`, today);
  }
  requireIndex(name, "focus", focus, tasks.length);
}

function todayLabel(ticks: readonly string[], today: number): string {
  if (today === ticks.length) return `Today: end of ${ticks.at(-1)}`;
  const position = Number.isInteger(today) ? "start of" : "during";
  return `Today: ${position} ${ticks[Math.floor(today)]}`;
}

/**
 * Builds a task schedule on one click and highlights the focus task and today's position on the next.
 *
 * @throws {Error} When a tick, task, today position or focus index is invalid.
 */
export function Gantt(props: DataProps<"gantt">): ReactNode {
  validate(props);
  const { at = 0, accent, title, source, ticks, tasks, today, focus = 0 } = props;
  const { clicks } = useSlide();
  const frame = useChartFrame();
  const heading = useRef<HTMLDivElement>(null);
  const rules = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const todayLine = useRef<HTMLDivElement>(null);
  const todayCaption = useRef<HTMLSpanElement>(null);
  const data = theme().data;
  const focusColor = ink(accent ?? data.accent, 3);
  const percent = (time: number) => (time / ticks.length) * 100;
  const headings = shownLabels(ticks.length);
  // Leave a gap between adjacent headings when both use their full width.
  const headingWidth = `${percent((headings[1] ?? 1) * 0.96)}%`;
  const todayX = percent(today ?? 0);

  useTemplateMotion(
    at,
    (tl) => {
      addFrameEntrance(tl, frame);
      const grid = { duration: duration.slow, ease: ease.land };
      tl.fromTo(rules.current, { "--line-wipe": 0 }, { "--line-wipe": 1, ...grid }, 0);
      tl.fromTo(
        heading.current,
        { autoAlpha: 0, clipPath: "inset(-10% 100% -10% -10%)" },
        { autoAlpha: 1, clipPath: "inset(-10% -10% -10% -10%)", ...grid },
        0,
      );
      const taskLabels = Array.from(labels.current?.children ?? []);
      const bars = Array.from(marks.current?.children ?? []);
      // Map calendar time, not row order, to one sweep. Give even a short task room to grow.
      const first = Math.min(...tasks.map((task) => task.start));
      const last = Math.max(...tasks.map((task) => task.end));
      const spread = Math.min(duration.slow - stagger, stagger * 3 * (tasks.length - 1));
      const time = (tick: number) => (spread * (tick - first)) / (last - first);
      tasks.forEach((task, index) => {
        const when = time(task.start);
        tl.fromTo(
          taskLabels[index] ?? null,
          { autoAlpha: 0, clipPath: "inset(-10% 0% -10% 100%)" },
          { autoAlpha: 1, clipPath: "inset(-10% -10% -10% -10%)", ...grid },
          when,
        );
        tl.fromTo(
          bars[index] ?? null,
          { scaleX: 0, transformOrigin: "0% 50%" },
          {
            scaleX: 1,
            duration: duration.slow + time(task.end) - time(task.start),
            ease: ease.heavy,
          },
          when,
        );
      });
    },
    [
      (tl) => {
        const start = tl.duration();
        const bars = Array.from(marks.current?.children ?? []);
        const taskLabels = Array.from(labels.current?.children ?? []);
        const timing = { duration: duration.slow, ease: ease.heavy };
        tl.fromTo(
          bars[focus] ?? null,
          { backgroundColor: data.mark },
          { backgroundColor: focusColor, ...timing },
          start,
        );
        tl.fromTo(
          taskLabels[focus] ?? null,
          { color: data.label },
          { color: focusColor, ...timing },
          start,
        );
        addStepBack(
          tl,
          {
            marks: bars.filter((_, index) => index !== focus),
            texts: taskLabels.filter((_, index) => index !== focus),
          },
          start,
          timing,
        );
        if (today !== undefined) {
          tl.fromTo(
            todayLine.current,
            { scaleY: 0, transformOrigin: "50% 0%", visibility: "hidden" },
            { scaleY: 1, visibility: "visible", ...timing },
            start,
          );
          tl.fromTo(
            todayCaption.current,
            { autoAlpha: 0, clipPath: "inset(0% 0% 100% 0%)" },
            {
              autoAlpha: 1,
              clipPath: "inset(-10% -10% -10% -10%)",
              duration: duration.base,
              ease: ease.heavy,
            },
            start + duration.base,
          );
        }
      },
    ],
  );

  return (
    <ChartFrame
      template="gantt"
      frame={frame}
      title={title}
      label={`Gantt chart, ${tasks.length} tasks, ${ticks[0]} to ${ticks.at(-1)}`}
      source={source}
      hidden={clicks < at}
    >
      <div
        className={styles.schedule}
        style={{ gridTemplateRows: `auto repeat(${tasks.length}, minmax(min-content, 1fr)) auto` }}
      >
        <div className={styles.heading} ref={heading} aria-hidden="true">
          {headings.map((index) => {
            // Beyond the plot, a centred edge heading can use 0.7em of the panel padding.
            const edge = index === 0 || index === ticks.length - 1;
            return (
              <span
                key={index}
                style={{
                  left: `${percent(index + 0.5)}%`,
                  maxWidth: edge
                    ? `min(${headingWidth}, calc(${percent(1)}% + 1.4em))`
                    : headingWidth,
                }}
              >
                {ticks[index]}
              </span>
            );
          })}
        </div>
        <div className={styles.labels} ref={labels} aria-hidden="true">
          {Array.from(tasks.entries(), ([index, { label }]) => (
            <span key={index}>{label}</span>
          ))}
        </div>
        <div className={styles.plot}>
          <PlotLines wipe={rules}>
            <path
              className={styles.rule}
              d={Array.from(
                { length: ticks.length + 1 },
                (_, index) => `M ${percent(index)} 0 V 100`,
              ).join(" ")}
            />
          </PlotLines>
          <div className={styles.marks} ref={marks}>
            {Array.from(tasks.entries(), ([index, { label, start, end }]) => (
              <span
                key={index}
                className={styles.bar}
                style={{
                  gridRow: index + 1,
                  marginLeft: `${percent(start)}%`,
                  width: `${percent(end - start)}%`,
                }}
                role="img"
                // An end on a column edge belongs to the last column the bar actually covered.
                aria-label={`${label}: ${ticks[Math.floor(start)]} to ${ticks[Math.ceil(end) - 1]}`}
                aria-current={index === focus && clicks > at ? "true" : undefined}
              />
            ))}
          </div>
          {today !== undefined ? (
            <div className={styles.todayLine}>
              <PlotLines wipe={todayLine}>
                <line className={styles.todayStroke} x1={todayX} x2={todayX} y1={0} y2={100} />
              </PlotLines>
            </div>
          ) : null}
        </div>
        {today !== undefined ? (
          <div className={styles.todaySlot}>
            <span
              ref={todayCaption}
              className={styles.todayCaption}
              style={{ translate: `clamp(0px, calc(${todayX}cqi - 50%), calc(100cqi - 100%)) 0` }}
              role="note"
              aria-label={todayLabel(ticks, today)}
            >
              <span aria-hidden="true">Today</span>
            </span>
          </div>
        ) : null}
      </div>
    </ChartFrame>
  );
}
