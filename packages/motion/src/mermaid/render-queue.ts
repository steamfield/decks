/**
 * Runs diagram renders one at a time. `mermaid.initialize` sets global state, so a render that
 * started while another was configuring would draw with the other's theme.
 */

let tail: Promise<unknown> = Promise.resolve();

/**
 * Runs `task` after every task queued before it has settled, and returns its result.
 *
 * @throws Whatever `task` throws; the queue moves on to the next task either way.
 */
export function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const turn = tail.then(task);
  // The caller receives the failure through `turn`; the queue only needs to know it finished.
  tail = turn.catch(() => undefined);
  return turn;
}
