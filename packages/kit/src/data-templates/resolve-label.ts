/**
 * Resolves a name an author wrote (a series, a column, a row) to the one entry it labels.
 * Agents and speakers refer to data by name, and a name survives a reorder that an index does
 * not, so directable props take labels and this module turns them into indexes.
 */
import { invalid } from "./validate";

/**
 * Finds the index of the one entry whose label is exactly `name`.
 *
 * @param noun - What an entry is, singular, for the message: "series", "x label", "column", "row".
 * @throws {Error} When `name` is not a string, labels no entry (the message lists every label),
 *   or labels more than one.
 */
export function resolveLabel(
  template: string,
  prop: string,
  name: unknown,
  labels: readonly string[],
  noun: string,
): number {
  const choices = [...new Set(labels)].map((label) => JSON.stringify(label)).join(", ");
  if (typeof name !== "string") invalid(template, prop, `be one of ${choices}`, name);
  const matches = labels.flatMap((label, index) => (label === name ? [index] : []));
  const [first] = matches;
  if (first === undefined) invalid(template, prop, `be one of ${choices}`, name);
  if (matches.length > 1)
    throw new Error(
      `${template} ${prop} must name one ${noun}, but ${JSON.stringify(name)} labels ${matches.length} ${plural(noun)}; rename one`,
    );
  return first;
}

/** The plural of an entry noun; "series" is its own plural. */
function plural(noun: string): string {
  return noun.endsWith("s") ? noun : `${noun}s`;
}
