/** Gives up on a step whose page has stopped advancing, and says where it stopped. */
import type { Page } from "playwright-core";
import { DeckError } from "./errors";

const patience = 60_000;

/** Where a step has got to, readable even when its page no longer answers. */
export interface Progress {
  pass: string;
  time: number;
  busy: string;
  page?: Page;
  before?: Buffer;
  /** Set by `withDeadline`. Call it whenever the step's clock moves on. */
  moved?: () => void;
}

/**
 * Runs `record` until it finishes or goes a minute without moving on. A slow slide on a busy
 * machine keeps going; play-step's ten seconds of motion bound how long that can last.
 * @throws {DeckError} When the step stalls. Capture errors propagate.
 */
export async function withDeadline<T>(
  path: string,
  progress: Progress,
  record: () => Promise<T>,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stalled = new Promise<never>((_, reject) => {
    const giveUp = () => {
      reject(
        new DeckError(
          `${path} stopped moving for ${patience / 1000} s in ${progress.pass} at ${progress.time} ms. Last busy probe: ${progress.busy}. Check the slide and retry.`,
        ),
      );
      // The page is already lost; closing it frees the worker for the next step.
      progress.page?.close().catch(() => {});
    };
    progress.moved = () => {
      clearTimeout(timer);
      timer = setTimeout(giveUp, patience);
    };
    progress.moved();
  });
  try {
    return await Promise.race([record(), stalled]);
  } finally {
    clearTimeout(timer);
    progress.moved = undefined;
  }
}
