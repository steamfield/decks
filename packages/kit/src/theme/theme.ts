import { THEME_NAMES } from "@react-decks/core";
import classic from "./theme-classic.json";
import planes from "./theme-planes.json";
import { type Hue, resolveTheme as resolve, type Theme, themeCss } from "./theme-resolve";

const LOOKS = { planes, classic };

let registered: { name: string; tokens: unknown } | undefined;
let active: Theme | undefined;
let sheet: HTMLStyleElement | undefined;
export type InkStep = 1 | 2 | 3 | 4;
const initial = resolveTheme();
export let CATEGORICAL_COLORS: string[] = initial.categorical;
export let CANVAS: string = initial.surfaces.canvas;

/** Makes a built-in theme's tokens what `extends: name` means. The generated entry calls it. */
export function registerTheme(name: string, tokens: unknown): void {
  registered = { name, tokens };
}

/**
 * The deck's theme merged over the look it `extends`: `planes`, or `classic`, the default before
 * 1.6. A theme that extends nothing was written against that one, so it keeps `classic`. Any other
 * name has to be the theme the build loaded, since a theme is a stylesheet as well as tokens.
 *
 * @throws {Error} When `extends` names a theme that is not loaded, or a token cannot be used.
 */
export function resolveTheme(deckTheme?: unknown): Theme {
  if (deckTheme === undefined) return resolve(planes);
  const look =
    typeof deckTheme === "object" && deckTheme && "extends" in deckTheme
      ? deckTheme.extends
      : "classic";
  if (registered && look === registered.name)
    return { ...resolve(registered.tokens, deckTheme), look: registered.name };
  if (THEME_NAMES.some((name) => name === look))
    throw new Error(
      `theme: ${JSON.stringify(look)} is not loaded. Name it in the deck's theme.json ("extends": ${JSON.stringify(look)}), where the build can load its styles.`,
    );
  if (look !== "planes" && look !== "classic")
    throw new Error(`theme: extends must be "planes" or "classic", got ${JSON.stringify(look)}`);
  return { ...resolve(LOOKS[look], deckTheme), look };
}

export function installTheme(value: Theme): void {
  const next = document.createElement("style");
  next.textContent = themeCss(value);
  if (sheet?.isConnected) sheet.replaceWith(next);
  else document.head.append(next);
  sheet = next;
  // The stylesheet's rules for a look select on this.
  document.documentElement.dataset.odLook = value.look;
  active = value;
  CATEGORICAL_COLORS = value.categorical;
  CANVAS = value.surfaces.canvas;
}

export function theme(): Theme {
  if (!active) throw new Error("No kit theme installed; call installTheme in setup.ts");
  return active;
}

/** The accent of a component that names none: the loaded theme's, or cyan in a deck with no theme. */
export function defaultAccent(): Hue {
  return registered ? theme().data.accent : "cyan";
}

export function ink(hue: Hue, step: 1 | 2 | 3 | 4): string {
  const [one, two, three, four] = theme().ramps[hue];
  return step === 1 ? one : step === 2 ? two : step === 3 ? three : four;
}
