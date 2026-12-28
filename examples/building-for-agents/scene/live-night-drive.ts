/** The one canvas the cover and the closing slide share for the night drive. */
import { createLiveCanvas } from "@steamfield/decks/motion";
import { FIELD, FRAME } from "../components/design";
import { RIDGE } from "../data/01-cover";
import type { NightDriveInks } from "./night-drive";

/**
 * The night drive as a live scene. Its code, three.js included, loads when a slide first needs it.
 * The still waits three seconds, because a scene that takes over from it has missed its sunrise.
 */
export const nightDrive = createLiveCanvas({
  name: "The night drive",
  stillAfter: 3,
  async open(canvas) {
    // Read before the import: a slide left while the scene loads takes the canvas out of the page.
    const inks = readInks(canvas);
    const { createNightDrive } = await import("./night-drive");
    return createNightDrive(canvas, {
      ridge: RIDGE,
      inks,
      horizon: FIELD.horizon / FRAME.height,
      sunX: FIELD.sunX / FRAME.width,
      crtLine: 4 / FRAME.width,
    });
  },
});

/** Reads the theme's custom properties: accents.hero-* and accents.sun-* in theme.json. */
function readInks(canvas: HTMLCanvasElement): NightDriveInks {
  const style = getComputedStyle(canvas);
  const ink = (token: string) => {
    const value = style.getPropertyValue(token).trim();
    if (!value) throw new Error(`The night drive needs ${token}, which the theme doesn't set.`);
    return value;
  };
  return {
    ink: ink("--od-hero-ink"),
    mid: ink("--od-hero-mid"),
    haze: ink("--od-hero-haze"),
    grid: ink("--od-hero-grid"),
    ridge: ink("--od-hero-ridge"),
    wire: ink("--od-hero-wire"),
    yellow: ink("--od-sun-yellow"),
    orange: ink("--od-sun-orange"),
    pink: ink("--od-sun-pink"),
    violet: ink("--od-sun-violet"),
  };
}
