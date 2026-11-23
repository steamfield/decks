/**
 * Live previews: one `decks dev` child per deck, reused while it runs, closed with the server.
 * The child validates the deck itself; a start that fails reports the CLI's own output.
 */
import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { once } from "node:events";
import { stripVTControlCharacters } from "node:util";
import { DeckError } from "../dev/errors";
import { decksCommand, decksEnv } from "./cli-runner";

// Followed by whitespace, so a URL cut at a chunk boundary is not taken before its end arrives.
const servedUrl = /http:\/\/\S+(?=\s)/;
const startTimeoutMs = 60_000;

/** The opener command for the current platform. */
function browserCommand(url: string): { command: string; args: string[] } {
  if (process.platform === "darwin") return { command: "open", args: [url] };
  // `start` takes the first quoted argument as a window title, so an empty one goes first.
  if (process.platform === "win32") return { command: "cmd", args: ["/c", "start", '""', url] };
  return { command: "xdg-open", args: [url] };
}

/** Opens `url` in the user's default browser; a missing opener is ignored. */
export function openInBrowser(url: string): void {
  const { command, args } = browserCommand(url);
  const opener = spawn(command, args, {
    detached: true,
    stdio: "ignore",
    windowsVerbatimArguments: true,
  });
  // The URL is also returned to the client, so a machine without an opener still has it.
  opener.on("error", () => {});
  opener.unref();
}

/**
 * Resolves with the first URL the child prints, then keeps draining its output so a full pipe
 * never blocks the server.
 *
 * @throws {DeckError} When the child exits, cannot start or prints no URL in time; the
 * message carries its output.
 */
function firstUrl(child: ChildProcessWithoutNullStreams, deck: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let output = "";
    const finish = (settle: () => void) => {
      clearTimeout(timer);
      child.stdout.off("data", onData);
      child.stderr.off("data", onData);
      child.off("close", onClose);
      child.off("error", onError);
      child.stdout.resume();
      child.stderr.resume();
      settle();
    };
    const onData = (chunk: string) => {
      output += chunk;
      const url = servedUrl.exec(stripVTControlCharacters(output))?.[0];
      if (url !== undefined) finish(() => resolve(url));
    };
    const failed = (reason: string, cause?: Error) =>
      new DeckError(
        `decks dev ${deck} ${reason}:\n${stripVTControlCharacters(output)}`,
        undefined,
        undefined,
        { cause },
      );
    const onClose = (code: number | null, signal: string | null) =>
      finish(() => reject(failed(`exited (${code ?? signal}) before serving`)));
    const onError = (error: Error) =>
      finish(() => reject(failed(`could not start: ${error.message}`, error)));
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      finish(() => reject(failed(`printed no URL within ${startTimeoutMs / 1000} s`)));
    }, startTimeoutMs);
    // Decoded as a stream, so a character split across two chunks arrives whole.
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("close", onClose);
    child.on("error", onError);
  });
}

/** Stops `child` and waits for it to exit; a child that already exited returns at once. */
async function stop(child: ChildProcessWithoutNullStreams): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, "close");
  child.kill("SIGTERM");
  await exited;
}

/**
 * The previews for the decks in `root`. `openUrl` is called on every successful `open`, since
 * the user may have closed the tab; a deck's server is started once and reused.
 *
 * `open` returns the deck's served URL, starting `decks dev` for it unless one is already
 * running or starting; a deck whose server has exited is started again on the next `open`.
 * `close` stops every server it started and waits for each to exit.
 *
 * @throws {DeckError} From `open`, when the child exits first, cannot start or prints no URL
 * within 60 s (the message carries the CLI's output), or when called after `close`.
 */
export function createPreviews(
  root: string,
  openUrl: (url: string) => void,
): { open(deck: string): Promise<string>; close(): Promise<void> } {
  const urls = new Map<string, Promise<string>>();
  const children = new Set<ChildProcessWithoutNullStreams>();
  let closed = false;

  const forget = (deck: string, url: Promise<string>) => {
    if (urls.get(deck) === url) urls.delete(deck);
  };

  const announce = (served: string) => {
    try {
      openUrl(served);
    } catch {
      // The URL also reaches the client, and the server runs either way: keep it cached.
    }
  };

  const start = (deck: string): Promise<string> => {
    const { command, args } = decksCommand(["dev", deck]);
    const child = spawn(command, args, { cwd: root, env: decksEnv(), stdio: "pipe" });
    children.add(child);
    const url = firstUrl(child, deck).then((served) => {
      announce(served);
      return served;
    });
    child.once("close", () => {
      children.delete(child);
      forget(deck, url);
    });
    url.catch(() => forget(deck, url));
    return url;
  };

  return {
    open(deck) {
      if (closed)
        return Promise.reject(
          new DeckError("Previews are closed; the Decks server is shutting down."),
        );
      const running = urls.get(deck);
      // The user may have closed the tab, or asks again in a later chat: open it each time.
      if (running !== undefined)
        return running.then((served) => {
          announce(served);
          return served;
        });
      const url = start(deck);
      urls.set(deck, url);
      return url;
    },
    async close() {
      closed = true;
      await Promise.all([...children].map(stop));
    },
  };
}
