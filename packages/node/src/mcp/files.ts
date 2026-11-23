/** Listing, reading, writing and deleting the files of one deck, for the MCP file tools. */

/** Every file in the deck as a sorted posix path, without node_modules, dist and dotfiles. */
export async function listFiles(_root: string, _deck: string): Promise<string[]> {
  throw new Error("not implemented");
}

/**
 * The text of one deck file.
 *
 * @throws {DeckError} When the deck or the file does not exist.
 */
export async function readDeckFile(_root: string, _deck: string, _file: string): Promise<string> {
  throw new Error("not implemented");
}

/**
 * Writes one deck file, creating its directories. Slide and component prose goes through the
 * same lint as the agent hook first.
 *
 * @throws {DeckError} With the lint report when the prose has error-level patterns; the file is
 * left as it was.
 */
export async function writeDeckFile(
  _root: string,
  _deck: string,
  _file: string,
  _content: string,
): Promise<void> {
  throw new Error("not implemented");
}

/**
 * Deletes one deck file.
 *
 * @throws {DeckError} When the deck or the file does not exist.
 */
export async function deleteDeckFile(_root: string, _deck: string, _file: string): Promise<void> {
  throw new Error("not implemented");
}
