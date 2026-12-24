import { readFile } from "node:fs/promises";
import { expect, it, onTestFinished } from "vitest";
import { fixture, renderSlide, repoPath, testServer } from "../dev/server.test-support";
import { loadDeck } from "../index";

const themed = { "theme.json": '{ "extends": "spot" }' };

/** The slide compiled by a deck's own Vite server and executed. */
async function compile(
  slide: string,
  files: Record<string, string> = themed,
  components: Record<string, string> = {},
) {
  const { dir } = await fixture(onTestFinished, { ...files, "slides/01-first.mdx": slide });
  return renderSlide(await testServer(await loadDeck(dir)), "/slides/01-first.mdx", components);
}

/** Every element the page receives in document order, as its tag and its part. */
async function partsOf(slide: string) {
  return (await compile(slide))
    .elements()
    .filter(({ type }) => typeof type === "string")
    .map(({ type, props }) => [type, props["data-deck-part"]]);
}

it("names a Markdown heading, paragraph and list by what they are for", async () => {
  expect(await partsOf("# Causes\n\nIn order.\n\n- Mail\n\n1. Phone")).toEqual([
    ["h1", "title"],
    ["p", "support"],
    ["ul", "items"],
    ["li", "item"],
    ["ol", "items"],
    ["li", "item"],
  ]);
});

it("leaves the paragraph and the list inside an item to the item", async () => {
  expect(await partsOf("- Mail\n\n  - Post\n\n- Phone")).toEqual([
    ["ul", "items"],
    ["li", "item"],
    ["p", undefined],
    ["ul", undefined],
    ["li", undefined],
    ["li", "item"],
    ["p", undefined],
  ]);
});

it("names a picture rather than the paragraph around it", async () => {
  expect(await partsOf("![The yard at noon](/yard.jpg)")).toEqual([
    ["p", undefined],
    ["img", "media"],
  ]);
});

it("makes a block quote the title, unless a heading already is", async () => {
  expect(await partsOf("> Nobody told me.\n\nA support lead")).toEqual([
    ["blockquote", "title"],
    ["p", undefined],
    ["p", "support"],
  ]);
  expect(await partsOf("# What we heard\n\n> Nobody told me.")).toEqual([
    ["h1", "title"],
    ["blockquote", undefined],
    ["p", "support"],
  ]);
});

it("calls a list a list whatever type class it has, as `decks new` writes one", async () => {
  const slide = await readFile(
    repoPath("packages/node/templates/conventional/slides/02-first-point.mdx"),
    "utf8",
  );
  expect(await partsOf(slide)).toEqual([
    ["div", undefined],
    ["h1", "title"],
    ["ul", "items"],
    ["li", "item"],
    ["li", "item"],
    ["li", "item"],
  ]);
  expect(
    await partsOf(
      '<ol><li className="od-body">Mail<ul className="od-body"><li>Post</li></ul></li></ol>',
    ),
  ).toEqual([
    ["ol", "items"],
    ["li", "item"],
    ["ul", undefined],
    ["li", undefined],
  ]);
});

it.each(["od-lede", "od-eyebrow", "od-caption"])(
  "keeps a block quote the title when its type is set by %s",
  async (name) => {
    expect(await partsOf(`<blockquote className="${name}">Nobody told me.</blockquote>`)).toEqual([
      ["blockquote", "title"],
    ]);
  },
);

/** The parts the headings of a slide get, in order. */
async function headingParts(slide: string) {
  const components = { Cover: "Cover", Step: "Step", TwoCol: "TwoCol" };
  return (await compile(slide, themed, components))
    .elements()
    .filter(({ type }) => /^h\d$/.test(String(type)))
    .map(({ props }) => props["data-deck-part"]);
}

it.each([
  ["a second heading", "<Cover>\n\n# Title\n\n## Subtitle\n\n### Date\n\n</Cover>"],
  ["one revealed on a click", "# Title\n\n<Step at={1}>\n\n## Subtitle\n\n### Date\n\n</Step>"],
])("gives siblings one title and makes %s support", async (_name, slide) => {
  expect(await headingParts(slide)).toEqual(["title", "support", "support"]);
});

it.each([
  [
    "that wrap them",
    "<TwoCol>\n<div>\n\n## Before\n\n</div>\n<div>\n\n## After\n\n</div>\n</TwoCol>",
  ],
  ["that are the headings", "<TwoCol>\n\n## Before\n\n## After\n\n</TwoCol>"],
])("leaves each column its own title, in columns %s", async (_name, slide) => {
  expect(await headingParts(slide)).toEqual(["title", "title"]);
});

it("does not count a heading the author named something else as the title", async () => {
  expect(await headingParts('<h1 data-deck-part="value">42</h1>\n\n## Minutes')).toEqual([
    "value",
    "title",
  ]);
});

it("names HTML written in the slide, and gives an element with no word for it nothing", async () => {
  expect(
    await partsOf("<div>\n  <h2>Causes</h2>\n  <small>Since May</small>\n  <svg />\n</div>"),
  ).toEqual([
    ["div", undefined],
    ["h2", "title"],
    ["small", "label"],
    ["svg", undefined],
  ]);
});

it.each([
  ["od-title", "title"],
  ["od-h2", "title"],
  ["od-quote", "title"],
  ["od-lede", "support"],
  ["od-body", "support"],
  ["od-quote-cite", "support"],
  ["od-eyebrow", "label"],
  ["od-section-num", "label"],
  ["od-caption", "caption"],
])("names a line with the kit's %s class %s, over its tag", async (name, part) => {
  expect(await partsOf(`<h1 className="wide ${name}">Mail</h1>`)).toEqual([["h1", part]]);
});

it("gives a component a part only when a type class says it is a line of type", async () => {
  const slide = await compile(
    '<Step at={1} className="od-lede">Mail</Step>\n\n<Cover># Hi</Cover>',
    themed,
    { Cover: "Cover", Step: "Step" },
  );
  const part = (name: string) => slide.elements(name).map(({ props }) => props["data-deck-part"]);
  expect(part("Step")).toEqual(["support"]);
  expect(part("Cover")).toEqual([undefined]);
});

it("keeps the part an author wrote, as an attribute or in a spread", async () => {
  expect(await partsOf('<h1 data-deck-part="value">42</h1>')).toEqual([["h1", "value"]]);
  expect(
    await partsOf(
      'export const own = { "data-deck-part": "value" };\n\n<h1 {...own} className="od-title">42</h1>',
    ),
  ).toEqual([["h1", "value"]]);
});

it("keeps the part a deck's rehype plugin wrote", async () => {
  const slide = await compile("# 42", {
    ...themed,
    "deck.config.ts": `export default { title: "Plugin deck", mdx: { rehypePlugins: [
      () => (tree) => { tree.children[0].properties.dataDeckPart = "value"; },
    ] } };`,
  });
  expect(slide.elements("h1").map(({ props }) => props["data-deck-part"])).toEqual(["value"]);
});

it("gives a classic deck's heading no new prop", async () => {
  const slide = await compile('# Causes\n\n<p className="od-lede">In order.</p>', {});
  expect(slide.elements("h1").map(({ props }) => props)).toEqual([{ children: "Causes" }]);
  expect(slide.props).not.toContain("data-deck-part");
});
