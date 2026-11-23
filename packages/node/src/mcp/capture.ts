/**
 * Screenshots and exports for the MCP server, run through the CLI, with Playwright's Chromium
 * installed on demand the first time a capture needs it.
 */

/** Installs Playwright's Chromium with Playwright's own installer, in a child process. */
export async function installPlaywrightChromium(): Promise<void> {
  throw new Error("not implemented");
}

/** Shows `path` in Finder or Explorer (the parent folder elsewhere); failures are ignored. */
export function revealInFileManager(_path: string): void {
  throw new Error("not implemented");
}

/**
 * Captures for the decks folder `root`. A capture that fails because Chromium is missing
 * installs it once per instance and runs again.
 *
 * @throws {DeckError} From either method, with the CLI's output, when the capture fails.
 */
export function createCapture(
  _root: string,
  _installChromium: () => Promise<void> = installPlaywrightChromium,
): {
  /** The slide at `click` as a 1280x720 PNG. */
  screenshot(deck: string, slide: number, click: number, signal?: AbortSignal): Promise<Buffer>;
  /** Writes `<root>/Exports/<deck>.<format>` and returns its absolute path. */
  exportDeck(deck: string, format: "html" | "pdf", signal?: AbortSignal): Promise<string>;
} {
  const pending = () => Promise.reject(new Error("not implemented"));
  return { screenshot: pending, exportDeck: pending };
}
