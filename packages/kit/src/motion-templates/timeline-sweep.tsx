import { duration, ease, type gsap } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import { arrive } from "./arrive";
import type { TemplateProps } from "./motion-template-props";
import { slidePlane } from "./slide-plane";
import styles from "./timeline-sweep.module.css";
import { useTemplateMotion } from "./use-template-motion";

export function TimelineSweep({
  events,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"timeline-sweep">) {
  if (!Number.isSafeInteger(at) || at < 0)
    throw new Error(`timeline-sweep: at must be a non-negative whole number, got ${at}`);
  if (events.length === 0 || events.length > 6)
    throw new Error(`timeline-sweep: events must contain 1 to 6 entries, got ${events.length}`);
  for (const [index, event] of events.entries())
    for (const field of ["date", "label"] as const)
      if (!event[field].trim())
        throw new Error(
          `timeline-sweep: events[${index}].${field} must contain text, got ${JSON.stringify(event[field])}`,
        );

  const { clicks } = useSlide();
  const current = Math.min(clicks - at, events.length - 1);
  const line = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const layout = (
    <div className={styles.timeline} style={{ color: ink(accent, 3) }}>
      <div data-deck-part="rule" className={styles.line} ref={line} aria-hidden="true" />
      <div data-deck-part="rule" className={styles.head} ref={head} aria-hidden="true" />
      <ol data-deck-part="items" className={styles.events} ref={list}>
        {Array.from(events.entries(), ([i, { date, label }]) => (
          <li
            data-deck-part="item"
            key={`event-${i + 1}`}
            aria-current={i === current ? "step" : undefined}
          >
            <span data-deck-part="marker" className={styles.stop} aria-hidden="true" />
            <strong data-deck-part="label">{date}</strong>
            <span data-deck-part="support">{label}</span>
          </li>
        ))}
      </ol>
    </div>
  );

  const sweepTo = (index: number) => (tl: gsap.core.Timeline) => {
    const item = list.current?.children[index];
    if (!item || !line.current || !head.current) return;

    const track = line.current.parentElement;
    if (!track) return;
    const start = tl.duration();
    const frame = 1 / 60;
    const column = 100 / events.length;
    const timing = { duration: duration.slow, ease: ease.heavy };
    // The entrance can still be running when the first step adds its distance.
    if (index === 0) {
      slidePlane(tl, track, start);
      arrive(tl, track, start);
      tl.fromTo(
        track,
        { "--first-date": "0%" },
        { "--first-date": `${column / 2}%`, ...timing },
        start,
      );
      tl.fromTo(
        head.current,
        { scale: 0 },
        { scale: 1, duration: duration.base, ease: ease.heavy },
        start,
      );
    } else {
      tl.fromTo(
        track,
        { "--travel": `${(index - 1) * column}%` },
        { "--travel": `${index * column}%`, immediateRender: index === 1, ...timing },
        start,
      );
    }
    const drop = start + duration.base;
    tl.fromTo(item, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, drop);
    tl.fromTo(
      item,
      { clipPath: "inset(-20% -10% 120% -10%)" },
      { clipPath: "inset(-20% -10% -20% -10%)", ...timing },
      drop,
    );
    tl.fromTo(
      item.children,
      { y: "-0.55em" },
      { y: 0, duration: duration.slow, ease: ease.land },
      drop + duration.quick,
    );
  };
  useTemplateMotion(
    at,
    sweepTo(0),
    events.slice(1).map((_, i) => sweepTo(i + 1)),
  );
  return layout;
}
