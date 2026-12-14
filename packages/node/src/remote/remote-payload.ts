/** The remote presenter's view of a deck, built from its config and scanned slides. */
import { join } from "node:path";
import type { RemoteDeck } from "@react-decks/core";
import type { ResolvedDeck } from "../dev/config";
import { DeckError } from "../dev/errors";
import { slideRemarkPlugins } from "../mdx/math";
import { renderNotes } from "../mdx/notes";
import { readSource } from "../mdx/read-source";
import type { ScannedSlide } from "../mdx/slides";

/**
 * The deck as the remote presenter sees it: title, talk length, and each visible slide's title,
 * clicks, planned time and rendered notes. A slide whose notes fail to compile is reported and
 * sent without notes.
 */
export async function remotePayload(
  deck: ResolvedDeck,
  slides: readonly ScannedSlide[],
  report: (error: DeckError) => void,
): Promise<RemoteDeck> {
  return {
    title: deck.config.title,
    ...(deck.config.duration === undefined ? {} : { duration: deck.config.duration }),
    slides: await Promise.all(
      slides.map(async ({ meta }) => {
        const file = join(deck.dir, meta.file);
        const notes = await renderNotes(
          await readSource(file),
          file,
          slideRemarkPlugins(deck.config),
        ).catch((cause: unknown) => {
          if (!(cause instanceof DeckError)) throw cause;
          report(cause);
          return [];
        });
        return {
          id: meta.id,
          title: meta.title,
          clicks: meta.clicks,
          ...(meta.time === undefined ? {} : { time: meta.time }),
          notes: notes ?? [],
        };
      }),
    ),
  };
}
