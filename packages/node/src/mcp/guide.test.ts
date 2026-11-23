import { readdir, readFile } from "node:fs/promises";
import { describe, expect, test } from "vitest";
import { DeckError } from "../dev/errors";
import { repoPath } from "../dev/server.test-support";
import { readGuide } from "./guide";

const skills = repoPath("plugins/decks/skills");

describe("readGuide", () => {
  test("with no topic returns the working-with-decks skill and names every topic", async () => {
    const guide = await readGuide();
    expect(guide).toContain(await readFile(`${skills}/working-with-decks/SKILL.md`, "utf8"));
    for (const name of await readdir(skills)) expect(guide).toContain(name);
  });

  test("returns a skill by name", async () => {
    expect(await readGuide("writing-slides")).toBe(
      await readFile(`${skills}/writing-slides/SKILL.md`, "utf8"),
    );
  });

  test("returns one reference file of a skill", async () => {
    expect(await readGuide("deck-data/references/provenance.md")).toBe(
      await readFile(`${skills}/deck-data/references/provenance.md`, "utf8"),
    );
  });

  test.each([
    "nope",
    "../../AGENTS.md",
    "deck-data/../../../AGENTS.md",
    "deck-data/references/missing.md",
  ])("rejects the topic %s and lists the skills", async (topic) => {
    const read = readGuide(topic);
    await expect(read).rejects.toThrow(DeckError);
    await expect(read).rejects.toThrow(/Unknown guide topic.*building-a-deck/);
  });
});
