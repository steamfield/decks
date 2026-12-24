/** Reads and checks the theme a deck names in `theme.json`, and writes the module that loads it. */
import { join } from "node:path";
import { THEME_NAMES, type ThemeName } from "@react-decks/core";
import { readSource } from "../mdx/read-source";
import { SHOW_START_FAILURE } from "./entry";
import { DeckError } from "./errors";

/** The files, relative to a deck, that decide which theme it has and whether the theme can load. */
export const THEME_FILE = "theme.json";
export const STYLES_FILE = "styles/index.css";

/** Names `extends` accepts that load no theme here: the kit still resolves these two by name. */
const NAMES_WITHOUT_A_THEME = ["planes", "classic"];

const KIT_STYLES = "@steamfield/decks/kit/styles.css";

/** The theme `theme.json` extends, or undefined for a classic deck. */
export async function readDeckTheme(dir: string): Promise<ThemeName | undefined> {
  const file = join(dir, THEME_FILE);
  const json = await readOptionalSource(file);
  if (json === undefined) return undefined;
  const name = namedTheme(json, file);
  if (name === undefined) return undefined;
  const known = [...THEME_NAMES, ...NAMES_WITHOUT_A_THEME].join(", ");
  if (typeof name !== "string")
    throw new DeckError(
      `extends must be the name of a theme, got ${JSON.stringify(name)}. Themes: ${known}.`,
      file,
    );
  const theme = THEME_NAMES.find((theme) => theme === name);
  if (!theme && !NAMES_WITHOUT_A_THEME.includes(name))
    throw new DeckError(`no theme is named ${JSON.stringify(name)}. Themes: ${known}.`, file);
  return theme;
}

/**
 * Checks that a themed deck's stylesheet leaves the kit's rules to the theme.
 *
 * @throws {DeckError} When `styles/index.css` imports the kit's stylesheet.
 */
export async function checkThemedStyles(dir: string, theme: ThemeName): Promise<void> {
  const file = join(dir, STYLES_FILE);
  const css = await readOptionalSource(file);
  const loc = css === undefined ? undefined : findKitImport(css);
  if (loc)
    throw new DeckError(
      `delete this import of ${KIT_STYLES}. The ${JSON.stringify(theme)} theme already loads the kit's styles, and this would load them again over the theme's.`,
      file,
      loc,
    );
}

/** The parts of a deck's theme files that a running dev server was set up from. */
export interface ThemeSetup {
  /** Changes when the server has to restart, and stays the same when only a token changes. */
  readonly key: string;
  /** The text of each theme file the deck has, by its name in the deck. */
  readonly sources: ReadonlyMap<string, string>;
}

/**
 * Reads the theme files without judging them, so a file that is broken still has a key to compare.
 *
 * @param afterChange - Set after a change event, when a file may be caught mid-write.
 */
export async function readThemeSetup(dir: string, afterChange = false): Promise<ThemeSetup> {
  const json = await readOptionalSource(join(dir, THEME_FILE), afterChange);
  const css = await readOptionalSource(join(dir, STYLES_FILE), afterChange);
  const sources = new Map<string, string>();
  if (json !== undefined) sources.set(THEME_FILE, json);
  if (css !== undefined) sources.set(STYLES_FILE, css);
  const importsKit = css !== undefined && findKitImport(css) !== undefined;
  return { key: JSON.stringify([extendsKey(json ?? "{}"), importsKit]), sources };
}

/**
 * The module the entry imports before the deck's `setup.ts`. Its import order is the cascade: the
 * kit's component styles, then the theme over them. The deck's own stylesheet follows in the entry.
 *
 * The entry imports it statically, so an error here never reaches the entry's own `catch`. The
 * module puts the message on the page itself.
 */
export function themeModule(name: ThemeName): string {
  const theme = `@steamfield/decks/themes/${name}`;
  return `import { installTheme, registerTheme, resolveTheme } from "@steamfield/decks/kit";
import "${theme}/theme.css";
import tokens from "${theme}/theme.json";
import own from "/${THEME_FILE}";
try {
  registerTheme(${JSON.stringify(name)}, tokens);
  installTheme(resolveTheme(own));
} catch (error) {
  ${SHOW_START_FAILURE}
  throw error;
}
export const theme = { name: ${JSON.stringify(name)}, shapes: tokens.shapes ?? 0 };`;
}

const KIT_IMPORT = /@import\s*(?:url\(\s*)?["']?@steamfield\/decks\/kit\/styles\.css/i;
/** Strings are matched too, so a comment mark inside one does not start a comment. */
const COMMENT_OR_STRING =
  /\/\*[\s\S]*?(?:\*\/|$)|"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'/g;

/** Where a stylesheet imports the kit's, or undefined when it does not. */
function findKitImport(css: string): { line: number; column: number } | undefined {
  const uncommented = css.replace(COMMENT_OR_STRING, (match) =>
    match.startsWith("/*") ? match.replace(/[^\n]/g, " ") : match,
  );
  const at = uncommented.search(KIT_IMPORT);
  if (at === -1) return undefined;
  const before = css.slice(0, at).split("\n");
  return { line: before.length, column: (before.at(-1)?.length ?? 0) + 1 };
}

/** What `theme.json` gives in `extends`, whatever its type. */
function namedTheme(json: string, file: string): unknown {
  let tokens: unknown;
  try {
    tokens = JSON.parse(json);
  } catch (cause) {
    if (!(cause instanceof SyntaxError)) throw cause;
    throw new DeckError(`not valid JSON: ${cause.message}.`, file, undefined, { cause });
  }
  if (typeof tokens !== "object" || tokens === null || Array.isArray(tokens))
    throw new DeckError(
      `must hold a JSON object, got ${Array.isArray(tokens) ? "an array" : JSON.stringify(tokens)}.`,
      file,
    );
  return "extends" in tokens ? tokens.extends : undefined;
}

/** The value of `extends`, or the whole text when it cannot be read. */
function extendsKey(json: string): string {
  try {
    return `extends ${JSON.stringify(namedTheme(json, THEME_FILE))}`;
  } catch (cause) {
    // Loading the deck reports this error. Here the text only has to differ from the last one.
    if (cause instanceof DeckError) return json;
    throw cause;
  }
}

/** The file's text, or undefined when there is no such file. */
async function readOptionalSource(file: string, afterChange = false): Promise<string | undefined> {
  try {
    return await readSource(file, afterChange);
  } catch (cause) {
    if (cause instanceof Error && "code" in cause && cause.code === "ENOENT") return undefined;
    throw cause;
  }
}
