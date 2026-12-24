import { DATA_TEMPLATE_NAMES, TEMPLATE_COMPOSITIONS } from "@react-decks/core";
import { describe, expect, it } from "vitest";
import { readSlide } from "./slides";

const kit = 'import { DataTemplate, MotionTemplate } from "@steamfield/decks/kit";\n\n';

/** The kind of a slide in a themed deck. `clicks` is set, so a template needs no list to count. */
function kindOf(body: string, componentNames: readonly string[] = []) {
  return readSlide(
    `---\nclicks: 0\n---\n${body}`,
    "slides/01-first.mdx",
    undefined,
    undefined,
    [],
    {
      componentNames: new Set(componentNames),
    },
  ).composition;
}

describe("a slide written in Markdown", () => {
  it.each([
    ["a heading alone", "# One claim", "statement"],
    ["a heading and paragraphs", "# One claim\n\nWhy it holds.\n\nAnd *since when*.", "statement"],
    ["a heading and a smaller one under it", "# One claim\n\n## Since May", "statement"],
    ["a heading and a list", "# Three causes\n\n- Mail\n- Phone", "list"],
    ["a heading and an ordered list", "# Three causes\n\n1. Mail\n2. Phone", "list"],
    ["a list alone", "- Mail\n- Phone", "list"],
    ["a block quote", "> Nobody told me.", "quote"],
    ["a block quote and who said it", "> Nobody told me.\n\nA support lead", "quote"],
    [
      "points revealed one click at a time",
      "# Causes\n\n<Steps from={1}>\n\n- Mail\n- Phone\n\n</Steps>",
      "list",
    ],
    [
      "a line revealed on a click",
      "# A claim\n\n<Step at={1}>Shown *later*.</Step>\n\n<Highlight at={2}>Said aloud</Highlight>",
      "statement",
    ],
    [
      "a revealed line with inline HTML in it",
      "# A claim\n\n<Step at={1}>Reply in <b>an hour</b></Step>",
      "statement",
    ],
    [
      "a revealed line broken in two",
      "# A claim\n\n<Step at={1}>Reply<br />today</Step>",
      "statement",
    ],
    [
      "a revealed reference link",
      "# A claim\n\n<Step at={1}>[The report][report]</Step>\n\n[report]: https://example.com",
      "statement",
    ],
    [
      "a claim with line comments and several comments in one place",
      "# One claim\n\n{// check the figure\n}\n\n{/* and */ /* the source */}",
      "statement",
    ],
    [
      "a claim with notes, a comment and an import around it",
      'import { ferry } from "../data/ferry";\n\n# One claim\n\n{/* check the figure */}\n\n<Notes>\n\n- Say hello\n\n</Notes>',
      "statement",
    ],
  ])("%s", (_name, body, kind) => {
    expect(kindOf(body)).toBe(kind);
  });

  it.each([
    ["an empty slide", ""],
    ["paragraphs with no heading", "Only a remark."],
    ["a list under two headings", "# Causes\n\n## Since May\n\n- Mail\n- Phone"],
    ["a value between two comments", "# Mail fell\n\n{/* a */ chart /* b */}"],
    ["a paragraph between the heading and the list", "# Causes\n\nIn order.\n\n- Mail\n- Phone"],
    ["a heading over a picture", "# The yard\n\n![The yard at noon](/yard.jpg)"],
    ["a heading over a picture by reference", "# The yard\n\n![Noon][yard]\n\n[yard]: /yard.jpg"],
    ["a heading over a picture in HTML", '# The yard\n\n<p><img src="/yard.jpg" alt="Noon" /></p>'],
    ["a heading over code", "# The route\n\n```ts\nroute();\n```"],
    ["a heading over a component the deck wrote", "# The yard\n\n<YardMap />"],
    ["a component the deck wrote, whatever its class", '<YardMap className="od-title" />'],
    ["MDX that does not parse", "# One claim\n\n<Step at={1}>"],
  ])("%s has no kind", (_name, body) => {
    expect(kindOf(body)).toBeUndefined();
  });
});

describe("a slide in a layout or the kit's frame", () => {
  it.each([
    ["Cover", "cover"],
    ["Section", "section"],
    ["Center", "statement"],
    ["TwoCol", "split"],
    ["ImageSide", "picture"],
  ])("<%s> is a %s slide", (layout, kind) => {
    expect(kindOf(`<${layout}>\n\n# Title\n\n<small>Since May</small>\n\n</${layout}>`)).toBe(kind);
  });

  it.each([
    ["a logo", "![Acme](/logo.svg)"],
    ["a link", '<a href="https://example.com">example.com</a>'],
    ["a link to a slide", '<Link to="2">Start</Link>'],
    ["a logo that travels", '<Morph id="logo"><img src="/logo.svg" alt="Acme" /></Morph>'],
    ["a smaller heading", "### Spring review"],
    ["a value", "{date}"],
  ])("<Cover> is still a cover with %s on it", (_what, extra) => {
    expect(kindOf(`<Cover>\n\n${extra}\n\n# Title\n\n</Cover>`)).toBe("cover");
  });

  it.each(["Link", "Morph"])("<Cover> holding the deck's own %s has no kind", (name) => {
    expect(
      kindOf(`<Cover>\n\n# Title\n\n<${name}>Start</${name}>\n\n</Cover>`, [name]),
    ).toBeUndefined();
  });

  it("<Cover> is still a cover with a runtime Link the slide imports", () => {
    const imported = 'import { Link } from "@steamfield/decks";\n\n';
    expect(kindOf(`${imported}<Cover>\n\n# Title\n\n<Link to="2">Start</Link>\n\n</Cover>`)).toBe(
      "cover",
    );
  });

  it.each(["Cover", "Section", "Center"])("<%s> with more than text is what it holds", (layout) => {
    const holding = (inner: string) => kindOf(`<${layout}>\n\n# Title\n\n${inner}\n\n</${layout}>`);
    expect(holding("- A point\n- Another")).toBe("list");
    expect(holding("```ts\nroute();\n```")).toBeUndefined();
    expect(holding("<YardMap />")).toBeUndefined();
    expect(holding('<Morph id="box"><div>Offline mode</div></Morph>')).toBeUndefined();
    expect(holding("<table><tbody><tr><td>1</td></tr></tbody></table>")).toBeUndefined();
  });

  it.each([
    ["is-cover", "cover"],
    ["is-close glow-amber", "close"],
    ["is-section", "section"],
    ["is-section is-section-viz", "section"],
    ["is-chart", "chart"],
  ])("an od-slide with %s is a %s slide", (variant, kind) => {
    expect(kindOf(`<div className="od-slide ${variant}">\n  <YardMap />\n</div>`)).toBe(kind);
  });

  it("a plain od-slide has the kind of what it holds", () => {
    const frame = (inner: string) => kindOf(`<div className="od-slide">\n${inner}\n</div>`);
    expect(frame('<p className="od-title">A claim</p>\n<small>Since May</small>')).toBe(
      "statement",
    );
    expect(frame('<h1 className="od-h2">Causes</h1>\n<ul><li>Mail</li></ul>')).toBe("list");
    expect(frame('<p className="od-quote">Nobody told me.</p>')).toBe("quote");
    expect(frame("<YardMap />")).toBeUndefined();
  });

  it("a heading over a motion template is a chart when the template draws one", () => {
    const under = (template: string) =>
      kindOf(`${kit}# Four stops\n\n<MotionTemplate template="${template}" />`);
    expect(under("bar-board")).toBe("chart");
    expect(under("process-flow")).toBeUndefined();
  });

  it("a story slide has no kind, even as a cover", () => {
    expect(
      kindOf('<div className="od-slide is-story is-cover">\n\n# Title\n\n</div>'),
    ).toBeUndefined();
  });
});

describe("a slide a template has to itself", () => {
  it("has the kind core lists for the motion template", () => {
    const kinds = Object.keys(TEMPLATE_COMPOSITIONS).map((name) => [
      name,
      kindOf(`${kit}<MotionTemplate template="${name}" />`),
    ]);
    expect(Object.fromEntries(kinds)).toEqual(TEMPLATE_COMPOSITIONS);
  });

  it("is a chart for every data template, alone or under a heading", () => {
    const kinds = DATA_TEMPLATE_NAMES.flatMap((name) => {
      const chart = `<DataTemplate template="${name}" />`;
      return [kindOf(`${kit}${chart}`), kindOf(`${kit}# Mail fell\n\n${chart}\n\nIn May.`)];
    });
    expect(new Set(kinds)).toEqual(new Set(["chart"]));
  });

  it("keeps its kind under a lower third", () => {
    const lowerThird = '<MotionTemplate template="lower-third" name="Ada" role="Lead" />';
    expect(kindOf(`${kit}<DataTemplate template="slope" />\n\n${lowerThird}`)).toBe("chart");
    expect(kindOf(`${kit}${lowerThird}\n\n<Cover># Mail</Cover>`)).toBe("cover");
    expect(kindOf(`${kit}${lowerThird}`)).toBeUndefined();
  });

  it.each([
    ["a template name that does not exist", '<MotionTemplate template="stat-brust" />'],
    ["a data template name that does not exist", '<DataTemplate template="pie" />'],
    ["a computed template name", "<MotionTemplate template={chosen} />"],
    ["a motion template under a heading", '# Wait\n\n<MotionTemplate template="stat-burst" />'],
  ])("has no kind for %s", (_name, body) => {
    expect(kindOf(kit + body)).toBeUndefined();
  });
});

describe("what a component name means", () => {
  it("follows a template or a layout imported under another name", () => {
    expect(
      kindOf(
        'import { MotionTemplate as Reel } from "@steamfield/decks/kit";\n\n<Reel template={"stat-burst"} />',
      ),
    ).toBe("number");
    expect(
      kindOf('import { Cover as Opening } from "@steamfield/decks";\n\n<Opening># Hi</Opening>'),
    ).toBe("cover");
  });

  it("does not take a component of the same name for the built-in", () => {
    const cover = "<Cover># Hi</Cover>";
    const template = '<MotionTemplate template="stat-burst" />';
    expect(kindOf(cover, ["Cover"])).toBeUndefined();
    expect(kindOf(template, ["MotionTemplate"])).toBeUndefined();
    expect(kindOf(`import { Cover } from "../parts/cover";\n\n${cover}`)).toBeUndefined();
    expect(kindOf(`export const Cover = () => null;\n\n${cover}`)).toBeUndefined();
  });
});
