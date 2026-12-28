/** Places each slide's words over the arch or its still. */
import { registerSettleProbe, useSlide } from "@steamfield/decks";
import { useLiveCanvas } from "@steamfield/decks/motion";
import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import { arch } from "../scene/live-arch";

const STILLS = import.meta.glob<string>("../stills/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

/** The set behind a slide: the simulation on the slide being shown, and its still everywhere else. */
export function Scene({ describe, children }: { describe: string[]; children: ReactNode }) {
  const { no, clicks, isActive } = useSlide();
  const { state, scene, ref } = useLiveCanvas(arch);
  const view = `${no}-${clicks}`;
  useLayoutEffect(() => scene?.show(view), [scene, view]);
  useEffect(() => {
    if (scene) return registerSettleProbe(scene.moving, "the arch");
  }, [scene]);

  const set = useRef<HTMLDivElement>(null);
  // The words of a slide's first picture wait for the camera. A press on the slide waits for nothing, and Back is quicker.
  const lastClick = useRef(clicks);
  useLayoutEffect(() => {
    set.current?.setAttribute("data-words", clicks < lastClick.current ? "back" : "on");
    lastClick.current = clicks;
  }, [clicks]);
  useLayoutEffect(() => {
    if (isActive && lastClick.current === 0) set.current?.setAttribute("data-words", "arriving");
  }, [isActive]);

  return (
    <div className="set" ref={set}>
      <img
        className="set-still"
        data-shown={state === "still"}
        src={STILLS[`../stills/${view}.webp`]}
        alt={describe[clicks]}
      />
      <div className="set-live" ref={ref} aria-hidden="true" />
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
