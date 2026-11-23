/**
 * The Decks plugin's skills as plain text, for clients that cannot load the skills themselves.
 * A topic is a skill name or one `skill/references/file.md` path; nothing else is readable.
 */
import { readdir, readFile } from "node:fs/promises";
import { DeckError } from "../dev/errors";

const indexSkill = "working-with-decks";
// Only these characters, so a topic can never climb out of the skills directory.
const referenceTopic = /^([a-z0-9-]+)\/references\/[A-Za-z0-9-]+\.md$/;

/** The skills directory: the repo's plugin from source, the bundled copy when published. */
function skillsDir(): URL {
  const source = import.meta.url.endsWith(".ts");
  return new URL(
    source ? "../../../../plugins/decks/skills/" : "./plugin/skills/",
    import.meta.url,
  );
}

/** Every skill directory name, sorted. */
async function skillNames(): Promise<string[]> {
  const entries = await readdir(skillsDir(), { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/** The file a topic names, relative to the skills directory, or undefined for no topic. */
function topicFile(topic: string, skills: string[]): string | undefined {
  if (skills.includes(topic)) return `${topic}/SKILL.md`;
  const skill = referenceTopic.exec(topic)?.[1];
  return skill !== undefined && skills.includes(skill) ? topic : undefined;
}

function unknownTopic(topic: string, skills: string[], cause?: unknown): DeckError {
  return new DeckError(
    `Unknown guide topic "${topic}". Topics: ${skills.join(", ")}.`,
    undefined,
    undefined,
    { cause },
  );
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

/**
 * The guide index (no topic), a skill's SKILL.md (a skill name) or one reference file
 * (`skill/references/file.md`).
 *
 * @throws {DeckError} When the topic names no skill or file; the message lists the skills.
 */
export async function readGuide(topic?: string): Promise<string> {
  const skills = await skillNames();
  if (topic === undefined) {
    const index = await readFile(new URL(`${indexSkill}/SKILL.md`, skillsDir()), "utf8");
    return `${index}\nGuide topics: ${skills.join(", ")}. Ask for one by name, or for one of its reference files as skill/references/file.md.\n`;
  }
  const file = topicFile(topic, skills);
  if (file === undefined) throw unknownTopic(topic, skills);
  try {
    return await readFile(new URL(file, skillsDir()), "utf8");
  } catch (error) {
    if (isMissingFile(error)) throw unknownTopic(topic, skills, error);
    throw error;
  }
}
