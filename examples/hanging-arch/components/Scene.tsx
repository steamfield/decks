import { registerSettleProbe, useSlide, useSlideScale } from "@steamfield/decks";
import { useMotionMode } from "@steamfield/decks/motion";
import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import type { StateName } from "../scene/player";
import { busy, enter, leave } from "../scene/stage";

const STILLS = import.meta.glob<string>("../stills/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

/** The set behind a slide: the simulation on the slide being shown, and its still everywhere else. */
export function Scene({ describe, children }: { describe: string[]; children: ReactNode }) {
  const { no, clicks, isActive, renderContext } = useSlide();
  const mode = useMotionMode();
  const scale = useSlideScale();
  const set = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const live = isActive && renderContext === "slide" && mode === "live";
  const state = `${no}.${clicks}` as StateName;

  useEffect(() => registerSettleProbe(busy, "the arch"), []);
  // The words of a slide's first picture wait for the camera. A press on the slide waits for nothing, and Back is quicker.
  const before = useRef(clicks);
  useLayoutEffect(() => {
    set.current?.setAttribute("data-words", clicks < before.current ? "back" : "on");
    before.current = clicks;
  }, [clicks]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only becoming live is an arrival, and Back to click 0 is not
  useLayoutEffect(() => {
    if (live && clicks === 0) set.current?.setAttribute("data-words", "arriving");
  }, [live]);
  useLayoutEffect(() => {
    if (live && host.current) enter({ element: host.current, state, scale });
  }, [live, state, scale]);
  useLayoutEffect(() => {
    const element = host.current;
    if (live && element) return () => leave(element);
  }, [live]);

  return (
    <div className="set" ref={set}>
      <img
        className="set-still"
        src={STILLS[`../stills/${no}-${clicks}.webp`]}
        alt={describe[clicks]}
      />
      <div className="set-live" ref={host} />
      <div className="words">{children}</div>
    </div>
  );
}

/** Words for one click or a span of them. They rise into place when a press brings them. */
export function Words({
  at,
  until = at,
  place,
  children,
}: {
  at: number;
  until?: number;
  place: string;
  children: ReactNode;
}) {
  const { clicks } = useSlide();
  if (clicks < at || clicks > until) return null;
  return <div className={`say ${place}`}>{children}</div>;
}
