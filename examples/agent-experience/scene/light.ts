/** The named lights of the talk. The hour moves on with the sections; the checks are always orange. */
import type { Light } from "./scene";

const ROOM = {
  floor: 860,
  eye: [960, 430],
  sun: [0.25, 0.75],
  haze: 0.7,
  ambient: 0.03,
  thick: 80,
  sunlight: 1,
  glow: 0.7,
  cloud: 1,
  stars: 0,
  near: 1,
} as const;

export const LIGHTS = {
  dawn: {
    ...ROOM,
    top: [0.05, 0.1, 0.42],
    mid: [0.85, 0.22, 0.4],
    low: [1.55, 0.5, 0.17],
    sunColor: [2.9, 1.02, 0.36],
  },
  /** White, for openings with a colour of their own. */
  screen: {
    ...ROOM,
    top: [0.42, 0.42, 0.45],
    mid: [0.62, 0.62, 0.62],
    low: [0.85, 0.85, 0.82],
    sunColor: [2.2, 2.2, 2.2],
  },
  morning: {
    ...ROOM,
    top: [0.2, 0.42, 0.95],
    mid: [0.2, 0.46, 1.05],
    low: [1.65, 0.74, 0.2],
    sunColor: [3.0, 1.45, 0.48],
  },
  noon: {
    ...ROOM,
    top: [0.2, 0.48, 1.05],
    mid: [0.5, 0.8, 1.15],
    low: [1.2, 1.15, 0.95],
    sunColor: [2.7, 2.2, 1.55],
  },
  overcast: {
    ...ROOM,
    top: [0.3, 0.35, 0.42],
    mid: [0.48, 0.54, 0.62],
    low: [0.68, 0.73, 0.78],
    sunColor: [0.95, 1.08, 1.25],
    sunlight: 0.8,
    cloud: 1.5,
  },
  /** The wrong answer and why: an overcast hour with the light going. */
  cold: {
    ...ROOM,
    top: [0.13, 0.19, 0.27],
    mid: [0.24, 0.32, 0.42],
    low: [0.4, 0.49, 0.58],
    sunColor: [0.5, 0.68, 0.92],
    sunlight: 0.7,
    ambient: 0.026,
    cloud: 1.4,
  },
  afternoon: {
    ...ROOM,
    ambient: 0.017,
    top: [0.34, 0.46, 0.85],
    mid: [1.0, 0.74, 0.5],
    low: [1.7, 0.86, 0.34],
    sunColor: [3.0, 1.35, 0.48],
  },
  late: {
    ...ROOM,
    ambient: 0.017,
    top: [0.72, 0.34, 0.5],
    mid: [1.5, 0.56, 0.3],
    low: [1.9, 0.8, 0.28],
    sunColor: [3.1, 1.02, 0.34],
  },
  lastLight: {
    ...ROOM,
    top: [0.05, 0.07, 0.3],
    mid: [0.5, 0.13, 0.5],
    low: [1.7, 0.36, 0.2],
    sunColor: [2.4, 0.62, 0.4],
    stars: 1,
  },
  /** Light from the next room, for the five checks. */
  check: {
    ...ROOM,
    floor: 868,
    eye: [960, 430],
    sun: [0.22, 0.62],
    haze: 0.16,
    ambient: 0.01,
    thick: 70,
    glow: 0.1,
    top: [0.98, 0.105, 0.006],
    mid: [1.15, 0.15, 0.007],
    low: [1.35, 0.225, 0.01],
    sunColor: [2.0, 0.31, 0.014],
  },
} as const satisfies Record<string, Light>;

export type LightName = keyof typeof LIGHTS;
