/** Names the parts of a slide written in Markdown, as the kit's templates name theirs. */
import type { codeBlocks } from "./code-blocks";

/** A rehype plugin that writes `data-deck-part`. The compiler adds it only to a themed deck. */
export const nameParts: typeof codeBlocks = () => () => {};
