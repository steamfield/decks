import { readFile } from "node:fs/promises";
import { COMPOSITIONS } from "@react-decks/core";
import { describe, expect, it, onTestFinished } from "vitest";
import { fixture, manifest, repoPath, serve, waitForWatcher } from "../dev/server.test-support";
import { loadDeck, scanSlides } from "../index";

describe("the kind in a deck's manifest", () => {
  const compositions = async (files: Record<string, string>) => {
    const { dir } = await fixture(onTestFinished, files);
    return (await scanSlides(await loadDeck(dir))).map(({ meta }) => meta.composition);
  };
  const themed = { "theme.json": '{ "extends": "spot" }' };

  it("is there for each slide that has one, and frontmatter wins over the slide's shape", async () => {
    expect(
      await compositions({
        ...themed,
        "slides/01-first.mdx": "# A claim",
        "slides/02-named.mdx": "---\ncomposition: close\n---\n# A claim",
        "slides/03-custom.mdx": "<svg />",
      }),
    ).toEqual(["statement", "close", undefined]);
  });

  it("is a list for the slide `decks new` writes, whose list has a type class", async () => {
    const slide = await readFile(
      repoPath("packages/node/templates/conventional/slides/02-first-point.mdx"),
      "utf8",
    );
    expect(await compositions({ ...themed, "slides/01-first.mdx": slide })).toEqual(["list"]);
  });

  it("knows a template the deck re-exports, renamed or not, from a component it replaced", async () => {
    expect(
      await compositions({
        ...themed,
        "components/kit.tsx":
          'export { MotionTemplate, MotionTemplate as Reel } from "@steamfield/decks/kit";\nexport const Cover = () => null;',
        "slides/01-first.mdx": '<MotionTemplate template="stat-burst" />',
        "slides/02-reel.mdx": '<Reel template="end-card" />',
        "slides/03-own.mdx": "<Cover># Hi</Cover>",
      }),
    ).toEqual(["number", "close", undefined]);
  });

  it("is absent from a classic deck, even when a slide names one", async () => {
    expect(
      await compositions({
        "slides/01-first.mdx": "# A claim",
        "slides/02-named.mdx": "---\ncomposition: close\n---\n# A claim",
      }),
    ).toEqual([undefined, undefined]);
  });

  it.each([
    ["themed", themed],
    ["classic", {}],
  ])(
    "rejects a composition outside the list in a %s deck, naming the list",
    async (_name, files) => {
      const failure = compositions({
        ...files,
        "slides/01-first.mdx": "---\ncomposition: hero\n---\n# A claim",
      });
      await expect(failure).rejects.toThrow(/01-first\.mdx: frontmatter composition:.*got "hero"/);
      for (const kind of COMPOSITIONS) await expect(failure).rejects.toThrow(`"${kind}"`);
    },
  );

  it("reloads the page when an edit changes the kind, and only then", async () => {
    const app = await serve({ ...themed, "slides/01-first.mdx": "# A claim" });
    const composition = async () => (await manifest(app)).manifest.slides[0].composition;
    const edit = async (body: string, message: "update" | "full-reload") => {
      await app.get("/slides/01-first.mdx");
      await app.checkpoint();
      const start = app.messages.length;
      const sent = (type: string) =>
        app.messages.slice(start).some((text) => text.includes(`"type":"${type}"`));
      await app.put("slides/01-first.mdx", body);
      await waitForWatcher(() => expect(sent(message)).toBe(true));
      await app.checkpoint();
      return sent("full-reload");
    };
    expect(await composition()).toBe("statement");
    expect(await edit("# Another claim", "update")).toBe(false);
    expect(await edit("# Another claim\n\n- With a point", "full-reload")).toBe(true);
    expect(await composition()).toBe("list");
  }, 60_000);
});
