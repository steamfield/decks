/**
 * The decks folder the MCP server works in: a Decks project whose decks sit at its top level,
 * with a node_modules link to the packages the server itself runs on.
 */

/** The folder used when the user has not chosen one: Documents/Decks in their home directory. */
export function defaultDecksFolder(): string {
  throw new Error("not implemented");
}

/** The node_modules directory that holds the React this module resolves. */
export function packagesDir(): string {
  throw new Error("not implemented");
}

/**
 * Creates the folder if needed, writes its decks.json when absent, and links node_modules to
 * `packagesDir()` unless a real node_modules directory is already there.
 */
export async function prepareWorkspace(_root: string): Promise<void> {
  throw new Error("not implemented");
}

/** Every deck registered in the folder's decks.json, by name, with its visible slide count. */
export async function listDecks(_root: string): Promise<{ name: string; slides: number }[]> {
  throw new Error("not implemented");
}

/**
 * The absolute path of a registered deck, or of `file` inside it.
 *
 * @throws {DeckError} When the deck is not registered, or `file` is absolute, leaves the deck,
 * or is under node_modules or dist.
 */
export function deckFile(_root: string, _deck: string, _file?: string): string {
  throw new Error("not implemented");
}
