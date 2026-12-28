/** What each planet's air is made of, in the units the shaders use: kilometres, and red, green and blue. */
import { rayleigh, WAVELENGTHS } from "../data/sky";

type Rgb = readonly [number, number, number];

export interface Air {
  /** Kilometres from the planet's middle to the ground, and to where the air ends. */
  readonly ground: number;
  readonly top: number;
  /** Scattering by molecules at the ground, per kilometre, and the height by which they thin out by e. */
  readonly gas: Rgb;
  readonly gasHeight: number;
  /** The same for dust and haze, with what it lets through counted apart from what it swallows. */
  readonly dust: Rgb;
  readonly dustSwallows: Rgb;
  readonly dustHeight: number;
  /** How strongly dust throws light onwards, 0 for every way alike and 1 for straight on. */
  readonly dustForward: Rgb;
  /** What ozone swallows in the middle of its layer, 25 km up. */
  readonly ozone: Rgb;
  /** The share of light the ground sends back. */
  readonly soil: Rgb;
}

const [red, green, blue] = WAVELENGTHS;

export const AIR: Record<"earth" | "mars", Air> = {
  earth: {
    ground: 6360,
    top: 6420,
    gas: [rayleigh(red) * 1000, rayleigh(green) * 1000, rayleigh(blue) * 1000],
    gasHeight: 8,
    dust: [0.0009, 0.0009, 0.0009],
    dustSwallows: [0.0001, 0.0001, 0.0001],
    dustHeight: 1.2,
    dustForward: [0.8, 0.8, 0.8],
    ozone: [0.00065, 0.00188, 0.000085],
    soil: [0.06, 0.09, 0.05],
  },
  // The dust is set by eye to Curiosity's photographs. Only its direction is measured: it swallows blue,
  // and what blue it scatters goes nearly straight on.
  mars: {
    ground: 3389.5,
    top: 3489.5,
    gas: [0.00002, 0.00005, 0.00012],
    gasHeight: 11,
    dust: [0.044, 0.039, 0.033],
    dustSwallows: [0.002, 0.0052, 0.0088],
    dustHeight: 11,
    dustForward: [0.66, 0.71, 0.81],
    ozone: [0, 0, 0],
    soil: [0.3, 0.16, 0.08],
  },
};
