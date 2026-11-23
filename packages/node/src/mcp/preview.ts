/** Live previews: one `decks dev` child per deck, reused while it runs, closed with the server. */

/** Opens `url` in the user's default browser; a missing opener is ignored. */
export function openInBrowser(_url: string): void {
  throw new Error("not implemented");
}

/** The previews for the decks in `root`. `openUrl` is called once per newly started server. */
export function createPreviews(
  _root: string,
  _openUrl: (url: string) => void,
): { open(deck: string): Promise<string>; close(): Promise<void> } {
  throw new Error("not implemented");
}
