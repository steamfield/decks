/** Reads what kind of slide an MDX file is from its syntax tree. */
import type { Composition } from "@react-decks/core";
import type { SlideTree } from "./clicks";

/** `componentNames` are the deck's own components, which replace a built-in of the same name. */
export function compositionOf(
  _tree: SlideTree,
  _componentNames: ReadonlySet<string>,
): Composition | undefined {
  return undefined;
}
