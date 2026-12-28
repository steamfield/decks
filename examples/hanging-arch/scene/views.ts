/** Where the camera stands. `at` is a point on the set, and `on` is where it lands on a 1920 x 1080 slide. */
export interface View {
  at: [number, number, number];
  on: [number, number];
  /** Slide pixels per metre at `at`. */
  scale: number;
  /** Degrees the camera has walked round to the right, and up. */
  round: number;
  up: number;
}

export const FIELD = 26; // degrees, top to bottom of a 1080 px slide
export const DESIGN = { width: 1920, height: 1080 };

export const VIEWS = {
  cover: { at: [0, 0, 0], on: [960, 965], scale: 322, round: 0, up: -4 },
  circle: { at: [0, 0, 0], on: [1310, 455], scale: 148, round: -14, up: 5 },
  hang: { at: [0, -0.32, 0], on: [1270, 525], scale: 162, round: 0, up: 0 },
  stand: { at: [0, 0, 0], on: [690, 480], scale: 150, round: 33, up: 5 },
  close: { at: [0, -0.32, 0], on: [960, 525], scale: 162, round: 0, up: 0 },
} satisfies Record<string, View>;

export const distance = (view: View) =>
  DESIGN.height / view.scale / 2 / Math.tan((FIELD * Math.PI) / 360);

export function position({ at, round, up, ...rest }: View): [number, number, number] {
  const away = distance({ at, round, up, ...rest });
  const [r, u] = [(round * Math.PI) / 180, (up * Math.PI) / 180];
  return [
    at[0] + away * Math.sin(r) * Math.cos(u),
    at[1] + away * Math.sin(u),
    at[2] + away * Math.cos(r) * Math.cos(u),
  ];
}
/** Which way the sunlight goes: right, down, into the wall. */
export const SUN: [number, number, number] = [0.52, -0.74, -0.66];
