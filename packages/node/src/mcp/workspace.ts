/**
 * The decks folder the MCP server works in: a Decks project whose decks sit at its top level,
 * with a node_modules link to the packages the server itself runs on.
 */
import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { mkdir, readlink, rm, symlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  posix,
  relative,
  resolve,
  sep,
  win32,
} from "node:path";
import { fileURLToPath } from "node:url";
import { loadDeck } from "../dev/config";
import { DeckError } from "../dev/errors";
import { scanSlides } from "../mdx/slides";

const registryText = `${JSON.stringify({ _config: { decksDir: "." } })}\n`;
const reservedSegments = new Set(["node_modules", "dist"]);
const drivePrefix = /^[A-Za-z]:/;

/** The folder used when the user has not chosen one: Documents/Decks in their home directory. */
export function defaultDecksFolder(): string {
  return join(homedir(), "Documents", "Decks");
}

/**
 * The node_modules directory that holds the React this module resolves.
 *
 * The walk goes up from this module without resolving symlinks: bun's isolated linker keeps the
 * real React under node_modules/.bun, beside none of the packages a deck also needs.
 *
 * @throws {Error} When no ancestor has a node_modules with React in it.
 */
export function packagesDir(): string {
  const start = dirname(fileURLToPath(import.meta.url));
  for (let dir = start; ; dir = dirname(dir)) {
    const candidate = basename(dir) === "node_modules" ? dir : join(dir, "node_modules");
    if (existsSync(join(candidate, "react", "package.json"))) return realpathSync(candidate);
    if (dirname(dir) === dir) break;
  }
  throw new Error(`No node_modules with React above ${start}. Reinstall the decks package.`);
}

/**
 * Creates the folder if needed, writes its decks.json when absent, and links node_modules to
 * `packagesDir()` unless a real node_modules directory is already there.
 *
 * @throws {Error} When the folder cannot be created or written (the system error, such as
 * EACCES), or when `packagesDir()` finds no packages.
 */
export async function prepareWorkspace(root: string): Promise<void> {
  await mkdir(root, { recursive: true });
  await writeRegistryIfAbsent(join(root, "decks.json"));
  await linkPackages(join(root, "node_modules"));
}

async function writeRegistryIfAbsent(path: string): Promise<void> {
  try {
    // "wx" fails on an existing file, so a user's registry is never overwritten.
    await writeFile(path, registryText, { flag: "wx" });
  } catch (cause) {
    if (errorCode(cause) !== "EEXIST") throw cause;
  }
}

async function linkPackages(link: string): Promise<void> {
  const target = packagesDir();
  const existing = lstatSync(link, { throwIfNoEntry: false });
  if (existing && !existing.isSymbolicLink()) return;
  if (existing) {
    if ((await readlink(link)) === target) return;
    await rm(link);
  }
  // "junction" makes a directory link on Windows without admin rights; elsewhere it is ignored.
  await symlink(target, link, "junction");
}

/**
 * Every deck registered in the folder's decks.json, by name, with its visible slide count, or
 * with the `problem` that kept its config or slides from loading, so one broken deck does not
 * hide the others.
 *
 * @throws {DeckError} When decks.json is missing or malformed.
 */
export async function listDecks(
  root: string,
): Promise<{ name: string; slides?: number; problem?: string }[]> {
  const decks = await Promise.all(
    registeredDecks(root).map(async ({ name, dir }) => {
      try {
        return { name, slides: (await scanSlides(await loadDeck(join(root, dir), name))).length };
      } catch (cause) {
        return { name, problem: cause instanceof Error ? cause.message : String(cause) };
      }
    }),
  );
  return decks.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The absolute path of a registered deck, or of `file` inside it.
 *
 * @throws {DeckError} When the deck is not registered, or `file` is empty, absolute, leaves the
 * deck (by `..` or through a symlink), is a link to nothing, or is under node_modules or dist.
 */
export function deckFile(root: string, deck: string, file?: string): string {
  const deckDir = registeredDeckDir(root, deck);
  if (file === undefined) return deckDir;
  const path = resolve(deckDir, insideDeckPath(file));
  const real = realExistingPart(path);
  // Reading or writing through a link to nothing would create or read its target, wherever it is.
  if (real === undefined)
    throw new DeckError(
      `File path "${file}" is a link to something that does not exist, and Decks does not follow broken links. delete_file removes the link.`,
    );
  assertWithin(deckDir, real, file);
  return path;
}

/**
 * Like `deckFile`, for removing `file` itself: only the folder holding it must stay in the deck,
 * so a broken link can be deleted (unlinking never touches a link's target).
 *
 * @throws {DeckError} As `deckFile`, except for a link to nothing.
 */
export function deckEntry(root: string, deck: string, file: string): string {
  const deckDir = registeredDeckDir(root, deck);
  const path = resolve(deckDir, insideDeckPath(file));
  const parent = realExistingPart(dirname(path));
  if (parent === undefined)
    throw new DeckError(`The folder holding "${file}" is a link to something that does not exist.`);
  assertWithin(deckDir, parent, file);
  return path;
}

function assertWithin(deckDir: string, real: string, file: string): void {
  const realDeck = realExistingPart(deckDir);
  if (realDeck === undefined || !isWithin(realDeck, real))
    throw new DeckError(`File path "${file}" leaves the deck directory through a symlink.`);
}

/**
 * The real path of the deepest part of `path` that exists, so a symlink anywhere along it is
 * followed; undefined when that part is a symlink to nothing.
 */
function realExistingPart(path: string): string | undefined {
  let existing = path;
  while (!lstatSync(existing, { throwIfNoEntry: false }) && dirname(existing) !== existing)
    existing = dirname(existing);
  try {
    return realpathSync(existing);
  } catch (cause) {
    if (errorCode(cause) !== "ENOENT") throw cause;
    return undefined;
  }
}

function isWithin(dir: string, path: string): boolean {
  const inside = relative(dir, path);
  return inside === "" || (!isAbsolute(inside) && inside.split(sep)[0] !== "..");
}

function registeredDeckDir(root: string, deck: string): string {
  const decks = registeredDecks(root);
  const entry = decks.find(({ name }) => name === deck);
  if (entry) return resolve(root, entry.dir);
  const names = decks.length
    ? decks.map(({ name }) => name).join(", ")
    : "none yet; create_deck makes one";
  throw new DeckError(`Unknown deck "${deck}". Decks in ${root}: ${names}.`);
}

/** `file` as a normalised posix path that stays in its deck and out of node_modules and dist. */
function insideDeckPath(file: string): string {
  const posixFile = file.replaceAll("\\", "/");
  // win32.isAbsolute misses a drive-relative path like "D:notes.md", which still names a drive.
  if (posix.isAbsolute(posixFile) || win32.isAbsolute(file) || drivePrefix.test(file))
    throw new DeckError(`File path "${file}" is absolute. Give a path relative to the deck.`);
  const inside = posix.normalize(posixFile);
  if (inside === ".") throw new DeckError(`File path "${file}" names the deck itself, not a file.`);
  const segments = inside.split("/");
  if (segments[0] === "..") throw new DeckError(`File path "${file}" leaves the deck directory.`);
  if (segments.some((segment) => reservedSegments.has(segment)))
    throw new DeckError(`File path "${file}" is under node_modules or dist, which decks manage.`);
  return inside;
}

/** The decks in `<root>/decks.json`, read from the folder itself rather than process.cwd(). */
function registeredDecks(root: string): { name: string; dir: string }[] {
  const path = join(root, "decks.json");
  let registry: unknown;
  try {
    registry = JSON.parse(readFileSync(path, "utf8"));
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    throw new DeckError(`Could not read ${path}: ${reason}`, undefined, undefined, { cause });
  }
  if (typeof registry !== "object" || registry === null || Array.isArray(registry))
    throw new DeckError(`${path} must hold a JSON object, got ${JSON.stringify(registry)}.`);
  return Object.entries(registry)
    .filter(([name]) => !name.startsWith("_"))
    .map(([name, entry]) => ({ name, dir: entryDir(path, name, entry) }));
}

function entryDir(path: string, name: string, entry: unknown): string {
  const dir = typeof entry === "object" && entry !== null ? Reflect.get(entry, "dir") : undefined;
  if (typeof dir === "string") return dir;
  throw new DeckError(
    `${path}: deck "${name}" needs a "dir" string, got ${JSON.stringify(entry)}.`,
  );
}

function errorCode(cause: unknown): unknown {
  return cause instanceof Error && "code" in cause ? cause.code : undefined;
}
