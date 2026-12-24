import { defaultAccent, ink, StoryCard, StoryStage, useStage } from "@steamfield/decks/kit";
import { duration, ease, stagger } from "@steamfield/decks/motion";
import { useRef } from "react";
import { FIRST_VALUES } from "../data/01-first";

const COPY = [
  {
    lead: "Keep the evidence in view.",
    body: "Replace these illustrative values with sourced observations.",
  },
  {
    lead: "Then point at what changed.",
    body: "The next click colours the column this card is about.",
  },
];

/** Stage units (the stage is 1920 by 1080): the baseline, a column's width and one unit of value. */
const FLOOR = 940;
const WIDTH = 200;
const UNIT = 32;

export function FirstStage() {
  const columns = useRef<SVGGElement>(null);
  const { clicks, copy, beats } = useStage({
    copy: COPY,
    enter: (timeline) => {
      timeline.fromTo(
        columns.current?.children ?? [],
        { scaleY: 0, transformOrigin: "50% 100%" },
        { scaleY: 1, duration: duration.base, ease: ease.land, stagger },
      );
    },
    beats: (timeline, beat) => {
      beat(0);
      timeline.fromTo(
        columns.current?.lastElementChild ?? null,
        { fill: ink("slate", 1) },
        { fill: ink(defaultAccent(), 3), duration: duration.slow, ease: ease.heavy },
        // The column answers the card, so it starts just after the card's new text.
        `+=${2 * stagger}`,
      );
      beat(1);
    },
  });
  return (
    <StoryStage
      beats={beats}
      click={clicks}
      stage={
        <>
          <g ref={columns} fill={ink("slate", 1)}>
            {FIRST_VALUES.map(({ month, value }, index) => (
              <rect
                key={month}
                x={940 + index * (WIDTH + 20)}
                y={FLOOR - value * UNIT}
                width={WIDTH}
                height={value * UNIT}
                rx={28}
              />
            ))}
          </g>
          {FIRST_VALUES.map(({ month }, index) => (
            <text
              key={month}
              className="od-stage-label"
              x={940 + index * (WIDTH + 20) + WIDTH / 2}
              y={FLOOR + 56}
              textAnchor="middle"
            >
              {month}
            </text>
          ))}
        </>
      }
      overlay={<h1 className="od-story-head">Say what the evidence shows.</h1>}
      card={<StoryCard lead={copy.lead} body={copy.body} />}
    />
  );
}
