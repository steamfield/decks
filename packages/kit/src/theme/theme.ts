import { THEME_NAMES } from "@react-decks/core";
import classic from "./theme-classic.json";
import { type Hue, resolveTheme as resolve, type Theme, themeCss } from "./theme-resolve";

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
 * The deck's theme merged over the one it `extends`. A deck that extends nothing, or `"classic"`, is
 * drawn in the kit's own look. Any other name has to be the theme the build loaded, since a theme is
 * a stylesheet as well as tokens.
 *
 * @throws {Error} When `extends` names a theme that is not loaded, or a token cannot be used.
 */
export function resolveTheme(deckTheme?: unknown): Theme {
  const name =
    typeof deckTheme === "object" && deckTheme && "extends" in deckTheme
      ? deckTheme.extends
      : "classic";
  if (registered && name === registered.name) return resolve(registered.tokens, deckTheme);
  if (name === "classic") return resolve(classic, deckTheme);
  if (THEME_NAMES.some((known) => known === name))
    throw new Error(
      `theme: ${JSON.stringify(name)} is not loaded. Name it in the deck's theme.json ("extends": ${JSON.stringify(name)}), where the build can load its styles.`,
    );
  throw new Error(
    `theme: extends must be one of ${[...THEME_NAMES, "classic"].map((known) => JSON.stringify(known)).join(", ")}, got ${JSON.stringify(name)}`,
  );
}

export function installTheme(value: Theme): void {
  const next = document.createElement("style");
  next.textContent = themeCss(value);
  if (sheet?.isConnected) sheet.replaceWith(next);
  else document.head.append(next);
  sheet = next;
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
