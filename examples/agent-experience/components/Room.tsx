/** A slide's root. It measures the parts on the page and lights them, or shows the state's still. */
import { useSlide } from "@steamfield/decks";
import {
  Drift,
  type DriftPose,
  type DriftRange,
  useDrift,
  useLiveCanvas,
} from "@steamfield/decks/motion";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { liveRoom } from "../scene/live-room";
import { measureLines, type PageBox } from "../scene/measure";
import { plateUrl } from "../scene/plates";
import { PAGE, type Scene } from "../scene/scene";
import { type Part, RoomParts } from "./parts";
import styles from "./Room.module.css";

/**
 * The wall goes on past the slide, so most of the move is the camera standing back. Going in further
 * would bring words to the edge.
 */
const RANGE: DriftRange = { wide: 0.9, close: 1.02, pan: [20, 10], seconds: 30 };
/** A still ends at the slide's edge, so it never gets smaller than the slide. */
const STILLS: DriftRange = { ...RANGE, wide: 1, close: 1.04 };
/** A live room moves its own camera, so the page over it stays where it was measured. */
const HELD: DriftPose = { zoom: 1, x: 0, y: 0 };

/** Where a still has drifted to, read from the layer that `Drift` moves. */
function poseOf(page: HTMLElement | null): DriftPose {
  const layer = page?.parentElement;
  if (!layer) return HELD;
  const { a, e, f } = new DOMMatrix(getComputedStyle(layer).transform);
  return { zoom: a, x: e, y: f };
}

const mounted = new WeakMap<Element, () => Scene>();

/**
 * The scene a slide's parts add up to right now.
 *
 * @param slide - A slide's root element, on screen and with its fonts loaded.
 * @throws {Error} when the slide has no Room, or its parts do not make one scene.
 */
export function sceneOf(slide: Element): Scene {
  const measure = mounted.get(slide);
  if (!measure) throw new Error("This slide has no <Room>.");
  return measure();
}

/**
 * One slide's wall. Its parts are ordinary page content, so they can be read, searched and
 * printed; the page's live room draws them when it is open, and a still stands in when it is not.
 */
export function Room({
  wall = 0,
  sunrise = false,
  children,
}: {
  /** Which stretch of wall this slide is on. The camera walks between neighbours. */
  wall?: number;
  /** Starts the room in the dark and brings the light up once: the cover. */
  sunrise?: boolean;
  children: ReactNode;
}) {
  const { id, clicks, isActive } = useSlide();
  const { state, scene: room, ref: screen } = useLiveCanvas(liveRoom);
  const drift = useDrift(RANGE);
  const stillDrift = useDrift(STILLS);
  const [parts] = useState(() => new Set<() => Part>());
  const page = useRef<HTMLDivElement>(null);
  const key = `${id}:${clicks}`;

  useLayoutEffect(() => {
    const slide = page.current?.closest("[data-deck-slide]");
    if (!slide) return;
    mounted.set(slide, () => {
      if (!page.current) throw new Error(`Slide ${id} was measured after it left the page.`);
      return assemble(id, page.current, parts, { wall, sunrise });
    });
    return () => {
      mounted.delete(slide);
    };
  }, [id, parts, wall, sunrise]);

  useLayoutEffect(() => room?.drift(drift, () => poseOf(page.current)), [room, drift]);

  // The parts register in their own layout effects, which run before this one.
  useLayoutEffect(() => {
    if (!room || !page.current) return;
    const element = page.current;
    const measure = () => assemble(id, element, parts, { wall, sunrise });
    room.show(key, measure());
    let first = true;
    const resized = new ResizeObserver(() => {
      if (!first) room.restate(key, measure());
      first = false;
    });
    for (const child of element.children) resized.observe(child);
    return () => resized.disconnect();
  }, [room, key, id, parts, wall, sunrise]);

  // A hidden neighbour is opening while the room is live, and doesn't need its still then.
  const plate = state === "opening" && !isActive ? undefined : plateUrl(id, clicks);
  return (
    <RoomParts value={parts}>
      <div className={styles.room} data-state={state}>
        <Drift {...(state === "still" && stillDrift ? stillDrift : { from: HELD, to: HELD })}>
          {plate && state !== "live" && <img className={styles.plate} src={plate} alt="" />}
          <div ref={screen} className={styles.screen} aria-hidden="true" />
          <div ref={page} className={styles.page}>
            {children}
          </div>
        </Drift>
      </div>
    </RoomParts>
  );
}

function assemble(
  id: string,
  page: HTMLElement,
  parts: ReadonlySet<() => Part>,
  place: Pick<Scene, "wall" | "sunrise">,
): Scene {
  const all = [...parts].map((read) => read());
  const lights = all.flatMap((part) => (part.kind === "light" ? [part.light] : []));
  const [light] = lights;
  if (!light || lights.length > 1)
    throw new Error(`Slide ${id} needs one <Light> in each state and has ${lights.length}.`);
  const rect = page.getBoundingClientRect();
  const box: PageBox = { left: rect.left, top: rect.top, scale: rect.width / PAGE.width };
  const words = (cut: "through" | "standing" | undefined) =>
    all.flatMap((part) =>
      part.kind === "words" && part.cut === cut ? measureLines(part.element, box) : [],
    );
  return {
    ...place,
    light,
    openings: all.flatMap((part) => (part.kind === "opening" ? [part.opening] : [])),
    cut: words("through"),
    solid: words("standing"),
    painted: words(undefined),
  };
}
