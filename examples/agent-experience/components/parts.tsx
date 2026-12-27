/**
 * What a slide is written with. Each part tells the enclosing Room what it is, and Room turns the
 * parts on the page into light. Positions are page pixels from the top left of the 16:9 page.
 */
import { useSlide } from "@steamfield/decks";
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  use,
  useLayoutEffect,
  useRef,
} from "react";
import { LIGHTS, type LightName } from "../scene/light";
import type {
  Cells as CellGrid,
  Light as LightValues,
  Opening as OpeningBox,
  Rgb,
} from "../scene/scene";
import styles from "./Room.module.css";

export type Part =
  | { readonly kind: "light"; readonly light: LightValues }
  | { readonly kind: "opening"; readonly opening: OpeningBox }
  | { readonly kind: "words"; readonly element: HTMLElement; readonly cut: Cut };

/** `through` cuts the letters out of the wall; `standing` leaves them in an opening. */
type Cut = "through" | "standing" | undefined;

/** The parts mounted in one Room, each read when the room is measured. */
export const RoomParts = createContext<Set<() => Part> | null>(null);

function usePart(read: () => Part) {
  const parts = use(RoomParts);
  if (!parts) throw new Error("This part belongs inside <Room>.");
  const latest = useRef(read);
  useLayoutEffect(() => {
    latest.current = read;
  });
  useLayoutEffect(() => {
    const part = () => latest.current();
    parts.add(part);
    return () => {
      parts.delete(part);
    };
  }, [parts]);
}

/** The hour and weather of a state: a named light, and what this state changes about it. */
export function Light({ from, ...changes }: { from: LightName } & Partial<LightValues>) {
  usePart(() => ({ kind: "light", light: { ...LIGHTS[from], ...changes } }));
  return null;
}

const TINTS = {
  day: [1, 1, 1],
  /** rr's own progress bar colours. */
  blue: [0.05, 0.2, 1],
  green: [0.03, 0.85, 0.22],
} as const satisfies Record<string, Rgb>;

interface Hole {
  /** Openings with the same id in two states are one hole that moves between them. */
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly tint?: keyof typeof TINTS;
  /** Leaves a niche in the wall where the opening is shut. */
  readonly recess?: boolean;
}

/** A rectangular hole in the wall. */
export function Opening({
  tint = "day",
  recess = false,
  shut = false,
  ...box
}: Hole & { shut?: boolean }) {
  usePart(() => ({
    kind: "opening",
    opening: { ...box, tint: TINTS[tint], recess, open: shut ? 0 : 1 },
  }));
  return null;
}

/** A grid of equal holes, one for each thing counted. `hole` is the size of one. */
export function Cells({
  columns,
  rows = 1,
  hole,
  lit = "all",
  tint = "day",
  recess = false,
  ...box
}: Hole & {
  columns: number;
  rows?: number;
  hole: readonly [number, number];
  lit?: CellGrid["lit"];
}) {
  usePart(() => ({
    kind: "opening",
    opening: {
      ...box,
      tint: TINTS[tint],
      recess,
      open: 1,
      cells: { columns, rows, w: hole[0], h: hole[1], lit },
    },
  }));
  return null;
}

/** Square holes that are not in a grid, one for each thing counted, given from left to right. */
export function Spots({
  id,
  x,
  y,
  spots,
  lit,
}: Pick<Hole, "id" | "x" | "y"> & Required<Pick<CellGrid, "spots" | "lit">>) {
  usePart(() => ({
    kind: "opening",
    opening: {
      id,
      x,
      y,
      w: Math.max(...spots.map(([left, , side]) => left + side)),
      h: Math.max(...spots.map(([, top, side]) => top + side)),
      tint: TINTS.day,
      recess: true,
      open: 1,
      cells: { columns: spots.length, rows: 1, w: 0, h: 0, spots, lit },
    },
  }));
  return null;
}

interface SayProps {
  readonly as?: "h1" | "h2" | "p" | "blockquote" | "code" | "span";
  readonly x: number;
  readonly y: number;
  readonly size: number;
  /** Wraps the text at this width. Without it, lines break only where the slide says. */
  readonly width?: number;
  readonly align?: "left" | "center" | "right";
  readonly face?: "head" | "poster" | "text" | "mono";
  /** `wall` is bright paint on concrete, `dim` and `quiet` step back from it, `ink` is for type over light. */
  readonly tone?: "wall" | "dim" | "quiet" | "ink";
  readonly leading?: number;
  readonly cut?: Cut;
  readonly children: ReactNode;
}

/**
 * Text at a place on the page. It is ordinary text laid out by CSS; the room draws it as paint on
 * the wall, or cuts it through. With `align="right"` or `"center"`, `x` is that edge or centre.
 */
export function Say({
  as: Tag = "p",
  x,
  y,
  size,
  width,
  align = "left",
  face = "head",
  tone = "wall",
  leading,
  cut,
  children,
}: SayProps) {
  const element = useRef<HTMLElement>(null);
  usePart(() => {
    if (!element.current)
      throw new Error("The room was measured before its words were on the page.");
    return { kind: "words", element: element.current, cut };
  });
  const style: CSSProperties & Record<`--${string}`, string | number | undefined> = {
    left: x,
    top: y,
    width,
    "--size": `${size}px`,
    lineHeight: leading,
  };
  return (
    <Tag
      ref={(node: HTMLElement | null) => {
        element.current = node;
      }}
      className={styles.say}
      data-face={face}
      data-tone={tone}
      data-align={align}
      data-cut={cut}
      style={style}
    >
      {children}
    </Tag>
  );
}

/** Says in words what an opening shows, for someone who cannot see it. */
export function Alt({ children }: { children: ReactNode }) {
  return <p className={styles.alt}>{children}</p>;
}

/** Shows its children at one click, or from one click on. */
export function When({
  click,
  from = click,
  until,
  children,
}: {
  click?: number;
  from?: number;
  until?: number;
  children: ReactNode;
}) {
  const { clicks } = useSlide();
  const last = until ?? (click === undefined ? Number.POSITIVE_INFINITY : click);
  return clicks >= (from ?? 0) && clicks <= last ? children : null;
}
