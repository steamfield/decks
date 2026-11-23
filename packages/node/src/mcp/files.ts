/** Listing, reading, writing and deleting the files of one deck, for the MCP file tools. */
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { glob } from "tinyglobby";
import { DeckError } from "../dev/errors";
import { runDecks } from "./cli-runner";
import { deckFile } from "./workspace";

/** Every file in the deck as a sorted posix path, without node_modules, dist and dotfiles. */
export async function listFiles(root: string, deck: string): Promise<string[]> {
  const files = await glob("**/*", {
    cwd: deckFile(root, deck),
    ignore: ["node_modules/**", "dist/**"],
    dot: false,
  });
  return files.sort();
}

/**
 * The text of one deck file.
 *
 * @throws {DeckError} When the deck or the file does not exist.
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
): Promise<void> {
  const path = deckFile(root, deck, file);
  await lintWrite(root, path, content);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

/** Runs `decks hook lint` on a planned write; the hook decides which files it lints. */
async function lintWrite(root: string, path: string, content: string): Promise<void> {
  const payload = { tool_name: "Write", tool_input: { file_path: path, content }, cwd: root };
  const lint = await runDecks(root, ["hook", "lint"], JSON.stringify(payload));
  if (lint.code !== 0)
    throw new DeckError(
      `The prose lint could not check ${path}, so it was not written.\n${lint.output}`,
    );
  const reason = denyReason(lint.stdout);
  if (reason !== undefined) throw new DeckError(reason);
}

/** The reason in a hook `deny` decision on stdout, if the hook printed one. */
function denyReason(stdout: string): string | undefined {
  for (const line of stdout.split("\n")) {
    if (!line.startsWith("{")) continue;
    const output: unknown = JSON.parse(line);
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
 * Deletes one deck file.
 *
 * @throws {DeckError} When the deck or the file does not exist.
 */
export async function deleteDeckFile(root: string, deck: string, file: string): Promise<void> {
  try {
    await unlink(deckFile(root, deck, file));
  } catch (cause) {
    throw missingFileError(cause, deck, file);
  }
}

/** A missing file as a DeckError naming it; any other failure passes through unchanged. */
function missingFileError(cause: unknown, deck: string, file: string): unknown {
  if (!(cause instanceof Error) || !("code" in cause) || cause.code !== "ENOENT") return cause;
  return new DeckError(`No file "${file}" in deck "${deck}".`, undefined, undefined, { cause });
}
