/**
 * `decks check` for the MCP server, with the lint hits the check only counts, for check_deck and
 * review_slide.
 */
import { runDecks } from "./cli-runner";

/**
 * Runs `decks check`; when it reports prose hits, also runs `decks lint` and appends its hits,
 * because the check only counts them and the model cannot run the lint itself. Both cover every
 * deck in the folder, so hits in another deck are named too.
 *
 * @throws {Error} The AbortError when `signal` aborts.
 */
export async function checkDecks(
  root: string,
  signal: AbortSignal,
): Promise<{ code: number; output: string }> {
  const check = await runDecks(root, ["check"], "", signal);
  if (check.code === 0 || !/prose hit/.test(check.output)) return check;
  const lint = await runDecks(root, ["lint"], "", signal);
  return { code: check.code, output: `${check.output.trim()}\n\n${lint.output.trim()}` };
}
