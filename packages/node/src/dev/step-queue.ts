/** Runs a deck's steps side by side, each on a page of its own. */

const width = 4;

/** Calls `run` for every item, four at a time, starting them in order. */
export async function runSteps<T>(
  items: readonly T[],
  run: (item: T, index: number) => Promise<void>,
): Promise<void> {
  const queue = items.entries();
  async function worker() {
    for (const [index, item] of queue) await run(item, index);
  }
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, worker));
}
