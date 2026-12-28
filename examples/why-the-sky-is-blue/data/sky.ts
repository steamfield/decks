/** Every figure on the slides. The scene adds its own in ../scene/air.ts. Sources are in ../data-sources.md. Retrieved 2026-12-27. */

/** Red, green and blue light in micrometres, as in Bruneton's atmosphere model. */
export const WAVELENGTHS = [0.68, 0.55, 0.44] as const;

/** Rayleigh scattering of sea-level air per metre at 1 micrometre. It falls with the fourth power of the wavelength. */
const RAYLEIGH_AT_ONE = 1.24062e-6;
export const rayleigh = (micrometres: number) => RAYLEIGH_AT_ONE * micrometres ** -4;

const [red, , blue] = WAVELENGTHS;
/** How many times as often air scatters blue light as red: 5.7. */
export const blueOverRed = Math.round((rayleigh(blue) / rayleigh(red)) * 10) / 10;

/** Kasten and Young 1989: how much air is in the way of a sun this many degrees up, with 1 for overhead. */
export function airMass(elevation: number): number {
  const zenith = ((90 - elevation) * Math.PI) / 180;
  return 1 / (Math.cos(zenith) + 0.50572 * (6.07995 + elevation) ** -1.6364);
}
/** 38 for a sun on the horizon. */
export const airAtSunset = Math.round(airMass(0));

/** Mean surface pressure in millibars, from NASA's fact sheets. */
const PRESSURE = { earth: 1014, mars: 6.36 };
/** 0.6: the pressure on Mars as a percentage of the pressure on Earth. */
export const marsPressure = Math.round((PRESSURE.mars / PRESSURE.earth) * 1000) / 10;
