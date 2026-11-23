/** The Decks plugin's skills as plain text, for clients that cannot load the skills themselves. */

/**
 * The guide index (no topic), a skill's SKILL.md (a skill name) or one reference file
 * (`skill/references/file.md`).
 *
 * @throws {DeckError} When the topic names no skill or file; the message lists the skills.
 */
export async function readGuide(_topic?: string): Promise<string> {
  throw new Error("not implemented");
}
