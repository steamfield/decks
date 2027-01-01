/**
 * The plain data one state of the room is made of. Lengths are page pixels: 1920x1080 with the
 * origin at the top left of the 16:9 page, which is centred in windows of another shape.
 */

/** The 16:9 page every slide is laid out on. */
export const PAGE = { width: 1920, height: 1080 } as const;
/** The point of the wall straight ahead of the viewer. The room zooms about it. */
export const AHEAD = { x: 960, y: 430 } as const;
/** The stretch of wall that can let light in: the page, and what other window shapes show around it. */
export const REGION = { x: -480, y: -300, width: 2880, height: 1620 } as const;
/** How far the camera walks from one wall to the next. Wider than any window's view of the wall. */
export const WALL = 2880;

/** Linear light, which may exceed 1. */
export type Rgb = readonly [number, number, number];
export type Point = readonly [number, number];

/** The hour, the weather and where the viewer stands. */
export interface Light {
  /** Where the wall meets the floor. */
  readonly floor: number;
  /** The point on the wall straight ahead of the viewer. */
  readonly eye: Point;
  /** The sun's slope, sideways and down, for each unit of depth into the room. */
  readonly sun: Point;
  readonly haze: number;
  readonly ambient: number;
  /** Depth of the wall. */
  readonly thick: number;
  readonly sunlight: number;
  /** How much an opening lights the wall around it. */
  readonly glow: number;
  readonly top: Rgb;
  readonly mid: Rgb;
  readonly low: Rgb;
  readonly sunColor: Rgb;
  /** Contrast of the clouds: 1 is a fair day. */
  readonly cloud: number;
  readonly stars: number;
  /** How close the camera is to the concrete: 1 is across the room. */
  readonly near: number;
}

/** A square hole's left and top, from the corner of its opening's box, and its side. */
export type Spot = readonly [x: number, y: number, side: number];

/** Holes that each stand for one thing being counted, in a grid unless `spots` says otherwise. */
export interface Cells {
  readonly columns: number;
  readonly rows: number;
  /** One hole of a grid. */
  readonly w: number;
  readonly h: number;
  /** Where each hole is when they are not in a grid, from left to right. */
  readonly spots?: readonly Spot[];
  /** The holes that are open, by index in reading order. */
  readonly lit: "all" | readonly number[];
}

/** A rectangular hole in the wall. Openings with the same id in two states are one hole that moves. */
export interface Opening {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** 0 is shut, 1 is open. */
  readonly open: number;
  readonly tint: Rgb;
  /** Leaves a niche in the wall, with a steel shutter at the back, where it is shut. */
  readonly recess: boolean;
  readonly cells?: Cells;
}

/** One line of type, placed on its baseline. */
export interface Line {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  /** A canvas font shorthand. */
  readonly font: string;
  readonly spacing: number;
  readonly color: string;
}

export interface Scene {
  /** Which stretch of wall the camera is at. */
  readonly wall: number;
  /** Starts the talk's slow sunrise when this is the first thing the audience sees. */
  readonly sunrise: boolean;
  readonly light: Light;
  readonly openings: readonly Opening[];
  /** Letters cut through the wall. */
  readonly cut: readonly Line[];
  /** Letters left standing in an opening. */
  readonly solid: readonly Line[];
  readonly painted: readonly Line[];
}
