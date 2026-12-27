/** A slide's root. It measures the parts on the page and lights them, or shows the state's still. */
import { useSlide } from "@steamfield/decks";
import { useMotionMode } from "@steamfield/decks/motion";
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { liveRoom, openLiveRoom, subscribeLiveRoom } from "../scene/live-room";
import { measureLines, type PageBox } from "../scene/measure";
import { plateUrl } from "../scene/plates";
import { PAGE, type Scene } from "../scene/scene";
import { type Part, RoomParts } from "./parts";
import styles from "./Room.module.css";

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
  const { id, clicks, renderContext, isActive } = useSlide();
  const live = useSyncExternalStore(subscribeLiveRoom, liveRoom);
  const moving = useMotionMode() === "live" && renderContext === "slide";
  const lit = moving && isActive && live.status !== "failed";
  const room = lit && live.status === "open" ? live.room : undefined;
  const [parts] = useState(() => new Set<() => Part>());
  const page = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const key = `${id}:${clicks}`;

  useEffect(() => {
    if (lit) openLiveRoom();
  }, [lit]);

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

  useLayoutEffect(() => {
    if (room && screen.current) return room.attach(screen.current);
  }, [room]);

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

  const state = room ? "live" : lit && live.status !== "late" ? "opening" : "still";
  // A hidden neighbour never shows its still while the deck is live.
  const plate = moving && !isActive ? undefined : plateUrl(id, clicks);
  return (
    <RoomParts value={parts}>
      <div className={styles.room} data-state={state}>
        {plate && state !== "live" && <img className={styles.plate} src={plate} alt="" />}
        <div ref={screen} className={styles.screen} aria-hidden="true" />
        <div ref={page} className={styles.page}>
          {children}
        </div>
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
