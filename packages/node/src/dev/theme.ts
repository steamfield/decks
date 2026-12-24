/** Finds the theme a deck names in `theme.json` and writes the module that loads it. */
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { THEME_NAMES, type ThemeName } from "@react-decks/core";

/** The theme `theme.json` extends, or undefined for a classic deck. */
export async function readDeckTheme(dir: string): Promise<ThemeName | undefined> {
  const file = join(dir, "theme.json");
  if (!existsSync(file)) return undefined;
  const { extends: name } = JSON.parse(await readFile(file, "utf8"));
  return THEME_NAMES.find((theme) => theme === name);
}

/**
 * The module the entry imports before the deck's `setup.ts`. Its import order is the cascade: the
 * kit's component styles, then the theme over them. The deck's own stylesheet follows in the entry.
 */
export function themeModule(name: ThemeName): string {
  const theme = `@steamfield/decks/themes/${name}`;
  return `import { installTheme, registerTheme, resolveTheme } from "@steamfield/decks/kit";
import "${theme}/theme.css";
import tokens from "${theme}/theme.json";
import own from "/theme.json";
registerTheme(${JSON.stringify(name)}, tokens);
installTheme(resolveTheme(own));
export const theme = { name: ${JSON.stringify(name)}, shapes: tokens.shapes ?? 0 };`;
}
