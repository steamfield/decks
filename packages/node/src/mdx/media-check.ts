/**
 * Checks at compile time that a `<Video>` whose `src` is a literal path names a file under the
 * deck's `public/` folder. Scaffold stub; lane 2/b implements it.
 */

/** A remark plugin; `deckDir` is the deck's folder, whose `public/` holds its media. */
export function checkMedia(deckDir: string) {
  return function checkMediaTransform(): void {
    void deckDir;
  };
}
