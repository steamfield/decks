/**
 * The `decks check` rule for a slide that declares `clicks:`: the declared count must reach the
 * last click its step components reveal on, or the presenter runs out of clicks before the
 * slide's last reveal.
 */
import { BUILD_TEMPLATES } from "@react-decks/core";
import matter from "gray-matter";
import type { PluggableList } from "unified";
import { DeckError } from "../../dev/errors";
import { reachClicks, type SlideReach } from "../../mdx/clicks";

/** What `decks check` reports for one slide: problems fail the check, notes do not. */
export interface ReachFindings {
  readonly problems: readonly string[];
  readonly notes: readonly string[];
}

const takesBuild = (template: string) => BUILD_TEMPLATES.some((name) => name === template);

/**
 * Compares a slide's declared `clicks:` with how far its step components reach. A declared count
 * above the reach is the author's own steps and passes. A template whose list prop is imported
 * cannot be counted without running the slide, so it is a note, never a pass or a problem. A
 * slide the counter cannot read at all (a computed `at`, a step inside an expression) gets no
 * finding: its declared `clicks:` is the remedy that counter error asks for.
 *
 * @param source - The slide file as written, frontmatter included.
 * @param file - The slide's path as `decks check` prints it.
 * @param declared - The frontmatter's `clicks:`.
 * @param cues - The last click the slide's `[click]` note cues reach, 0 without cues. `decks
 *   check` fails cues that stop short of `clicks:`, so the advice asks for more cues only when
 *   the slide has some.
 */
export function checkReach(
  source: string,
  file: string,
  declared: number,
  cues: number,
  motionNames: ReadonlyMap<string, string>,
  remarkPlugins: PluggableList,
): ReachFindings {
  const { content } = matter(source);
  // Blank the frontmatter rather than drop it, so reported lines match the file.
  const body = source.slice(0, source.length - content.length).replace(/[^\n]/g, " ") + content;
  let reach: SlideReach;
  try {
    reach = reachClicks(body, file, motionNames, remarkPlugins);
  } catch (cause) {
    if (cause instanceof DeckError) return { problems: [], notes: [] };
    throw cause;
  }
  const { clicks, reachedBy, reachedLine, uncounted } = reach;
  const raise =
    cues > 0
      ? `Raise clicks to ${clicks} and give the notes ${clicks} [click] cues`
      : `Raise clicks to ${clicks}`;
  const problems =
    reachedBy !== undefined && clicks > declared
      ? [
          `clicks: ${file}:${reachedLine} declares clicks: ${declared}, but its ${reachedBy} shows its last beat on click ${clicks}. ${raise}${takesBuild(reachedBy) ? ', or set build="together" to show it on arrival' : ""}.`,
        ]
      : [];
  const notes = uncounted.map(
    ({ template, prop, line }) =>
      `note: ${file}:${line} declares clicks: ${declared}, but its ${template} ${prop} is not an array literal, so check cannot count its beats. ${takesBuild(template) ? 'Set build="focus" or "together" for a fixed count, or check' : "Check"} with decks shot at click ${declared} that its last beat shows.`,
  );
  return { problems, notes };
}
