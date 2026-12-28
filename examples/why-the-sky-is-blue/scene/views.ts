/** What the camera sees on every slide and click. The scene moves from one of these to the next. */

export interface View {
  planet: "earth" | "mars";
  /** Degrees the sun stands above the horizon, and to the right of where the camera looks. */
  sun: number;
  aside: number;
  /** Kilometres above the ground. */
  height: number;
  /** Degrees the camera looks up, and from the top of the picture to the bottom. */
  up: number;
  field: number;
  /** How bright the picture is. */
  exposure: number;
  /** 1 for all the air there is, 0 for none. */
  air: number;
  /** 1 shows red, green and blue light side by side, 0 shows them together. */
  apart: number;
}

const sea: View = {
  planet: "earth",
  sun: 27,
  aside: 24,
  height: 0.03,
  up: 13,
  field: 44,
  exposure: 10,
  air: 1,
  apart: 0,
};
/** High enough to be out of the picture, so it favors no part of the sky. */
const high: View = { ...sea, sun: 60, aside: 0 };
const mars: View = { ...sea, planet: "mars", height: 0.02, up: 11, exposure: 6 };

const VIEWS = {
  "1-0": { ...sea, sun: 15, aside: 23, exposure: 11 },
  "2-0": sea,
  "2-1": { ...sea, air: 0 },
  "3-0": { ...high, apart: 1 },
  "3-1": high,
  "4-0": { ...high, exposure: 9 },
  "4-1": { ...sea, sun: 0, aside: 0, up: 11, exposure: 18 },
  "5-0": { ...sea, sun: -20.6, aside: 3, height: 400, up: -20.5, field: 13, exposure: 14 },
  "6-0": { ...mars, sun: 38, aside: 80 },
  "6-1": { ...mars, sun: 4, aside: 12, exposure: 11 },
  "7-0": { ...sea, sun: 52, aside: 40 },
} satisfies Record<string, View>;

export type State = keyof typeof VIEWS;
export const STATES = Object.keys(VIEWS).filter(isState);

/** Whether the talk has this slide and click, written as `4-1`. */
export function isState(name: string): name is State {
  return name in VIEWS;
}

export const viewOf = (state: State): View => VIEWS[state];
