/** Listing, reading, writing and deleting the files of one deck, for the MCP file tools. */
import { lstat, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { glob } from "tinyglobby";
import { DeckError } from "../dev/errors";
import { runDecks } from "./cli-runner";
import { deckEntry, deckFile } from "./workspace";

/**
 * Every file in the deck as a sorted posix path, without node_modules, dist and dotfiles at any
 * depth. Symlinked directories are not followed, so nothing outside the deck is listed.
 *
 * @throws {DeckError} When the deck is not registered.
 */
export async function listFiles(root: string, deck: string): Promise<string[]> {
  const files = await glob("**/*", {
    cwd: deckFile(root, deck),
    ignore: ["**/node_modules/**", "**/dist/**"],
    dot: false,
    followSymbolicLinks: false,
  });
  return files.sort();
}

/**
 * The text of one deck file.
 *
 * @throws {DeckError} When the deck or the file does not exist, or `file` is a directory.
 */
export async function readDeckFile(root: string, deck: string, file: string): Promise<string> {
  try {
    return await readFile(deckFile(root, deck, file), "utf8");
  } catch (cause) {
    throw missingFileError(cause, deck, file);
  }
}

/**
 * Writes one deck file, creating its directories. Slide and component prose goes through the
 * same lint as the agent hook first.
 *
 * @throws {DeckError} With the lint report when the prose has error-level patterns, or with the
 * hook's output when it could not lint; the file is left as it was.
 */
export async function writeDeckFile(
  root: string,
  deck: string,
  file: string,
  content: string,
  signal?: AbortSignal,
): Promise<void> {
  const path = deckFile(root, deck, file);
  await lintWrite(root, file, path, content, signal);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

/**
 * Runs `decks hook lint` on a planned write of the deck file `file` at `path`; the hook decides
 * which files it lints.
 */
async function lintWrite(
  root: string,
  file: string,
  path: string,
  content: string,
  signal?: AbortSignal,
): Promise<void> {
  const payload = { tool_name: "Write", tool_input: { file_path: path, content }, cwd: root };
  const lint = await runDecks(root, ["hook", "lint"], JSON.stringify(payload), signal);
  if (lint.code !== 0)
    throw new DeckError(
      `The prose lint could not check ${file}, so it was not written: ${withoutRepairAdvice(lint.output)}`,
    );
  const reason = denyReason(lint.stdout);
  if (reason !== undefined) throw new DeckError(reason);
}

/**
 * The hook's failure message without its advice to restore the scanner, which speaks to someone
 * repairing the Decks install, not to the model or the user of the MCP server.
 */
function withoutRepairAdvice(output: string): string {
  return output.replace(/ ?Restore the scanner[^\n]*?\.(?=\s|$)/, "").trim();
}

/** The reason in a hook `deny` decision on stdout, if the hook printed one. */
function denyReason(stdout: string): string | undefined {
  for (const line of stdout.split("\n")) {
    const output = parseJsonLine(line);
    const decision =
      typeof output === "object" && output !== null
        ? Reflect.get(output, "hookSpecificOutput")
        : undefined;
    if (typeof decision !== "object" || decision === null) continue;
    const reason: unknown = Reflect.get(decision, "permissionDecisionReason");
    if (Reflect.get(decision, "permissionDecision") === "deny" && typeof reason === "string")
      return reason;
  }
  return undefined;
}

/**
 * A line of stdout as JSON, or undefined when it is other output, such as a deck config's
 * console.log of an object, which prints `{ a: 1 }` and is not JSON.
 */
function parseJsonLine(line: string): unknown {
  if (!line.startsWith("{")) return undefined;
  try {
    return JSON.parse(line);
  } catch (cause) {
    if (cause instanceof SyntaxError) return undefined;
    throw cause;
  }
}

/**
 * Deletes one deck file.
 *
 * @throws {DeckError} When the deck or the file does not exist.
 */
export async function deleteDeckFile(root: string, deck: string, file: string): Promise<void> {
  const path = deckEntry(root, deck, file);
  try {
    // unlink on a directory fails with EPERM on macOS and EISDIR elsewhere; name it either way.
    if ((await lstat(path)).isDirectory())
      throw new DeckError(`"${file}" in deck "${deck}" is a directory, not a file.`);
    await unlink(path);
  } catch (cause) {
    if (cause instanceof DeckError) throw cause;
    throw missingFileError(cause, deck, file);
  }
}

/**
 * A missing file, or a directory given as one, as a DeckError naming it; any other failure
 * passes through unchanged.
 */
function missingFileError(cause: unknown, deck: string, file: string): unknown {
  const code = cause instanceof Error && "code" in cause ? cause.code : undefined;
  if (code === "ENOENT")
    return new DeckError(`No file "${file}" in deck "${deck}".`, undefined, undefined, { cause });
  if (code === "EISDIR")
    return new DeckError(
      `"${file}" in deck "${deck}" is a directory, not a file.`,
      undefined,
      undefined,
      {
        cause,
      },
    );
  return cause;
}
