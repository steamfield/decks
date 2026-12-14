import { expect, it, onTestFinished } from "vitest";
import { fixture, renderSlide, testServer, testVite } from "../dev/server.test-support";
import { loadDeck } from "../index";

const slidePath = "/slides/01-first.mdx";
const fence = (body: string, info = "") => `\`\`\`mermaid${info}\n${body}\n\`\`\``;
const flowchart = "flowchart LR\n  A-->B\n%% step\n  B-->C";

/**
 * A Vite server, never listened on, serving a deck whose only slide is `slide`. The framework's
 * motion module is replaced by a module exporting a bare `Mermaid`: the test reads the props the
 * compiler gives the element, and the real component is not the subject.
 */
async function serveSlide(slide: string) {
  const { dir } = await fixture(onTestFinished, {
    "deck.config.ts": `export default { title: "Diagrams", vite: ${JSON.stringify({
      ...testVite,
      resolve: { ...testVite.resolve, alias: { "@steamfield/decks/motion": "/motion-stub.ts" } },
    })} };`,
    "motion-stub.ts": "export function Mermaid() { return null; }",
    "slides/01-first.mdx": slide,
  });
  return testServer(await loadDeck(dir));
}

/** The `Mermaid` elements a slide renders, with the props the page receives. */
async function diagrams(slide: string) {
  const server = await serveSlide(slide);
  const rendered = await renderSlide(server, slidePath);
  const code = (await server.transformRequest(slidePath))?.code ?? "";
  return {
    rendered,
    code,
    elements: rendered
      .elements()
      .filter((element) => typeof element.type === "function" && element.type.name === "Mermaid"),
  };
}

it("compiles a fence to the Mermaid component with the fence text and a numeric at", async () => {
  const { elements } = await diagrams(`# Flow\n\n${fence(flowchart, " at=2")}`);
  expect(elements.map((element) => element.props)).toEqual([{ source: flowchart, at: 2 }]);
});

it("defaults at to 1", async () => {
  const { elements } = await diagrams(fence(flowchart));
  expect(elements.map((element) => element.props.at)).toEqual([1]);
});

it("keeps the Mermaid import out of a slide without a fence", async () => {
  const { code, elements } = await diagrams("# No diagram");
  expect(elements).toEqual([]);
  expect(code).not.toContain("DecksMermaid");
});

it("imports Mermaid once for two fences on a slide", async () => {
  const { code, elements } = await diagrams(
    `${fence(flowchart)}\n\n${fence("flowchart TD\n  X-->Y")}`,
  );
  expect(elements).toHaveLength(2);
  expect(code.match(/Mermaid as DecksMermaid/g)).toHaveLength(1);
});

it("does not highlight a mermaid fence as code", async () => {
  const { rendered } = await diagrams(`${fence(flowchart)}\n\n\`\`\`ts\nconst word = 1;\n\`\`\``);
  // The ts fence in the same slide is the control: it does become a pre.
  expect(rendered.elements("pre")).toHaveLength(1);
});

it.each([
  ["at=0", " at=0", "invalid mermaid fence option at=0"],
  ["at=x", " at=x", "invalid mermaid fence option at=x"],
  ['title="a"', ' title="a"', 'invalid mermaid fence option title="a"'],
  ["a repeated at", " at=2 at=3", "invalid mermaid fence option at=3"],
])(
  "rejects %s with the option, the slide file and the fence line",
  async (_name, info, message) => {
    const server = await serveSlide(`# Flow\n\n${fence(flowchart, info)}`);
    await expect(server.transformRequest(slidePath)).rejects.toThrow(message);
    await expect(server.transformRequest(slidePath)).rejects.toThrow("slides/01-first.mdx:3:1");
  },
);

it("rejects markers in a classDiagram, naming the kind", async () => {
  const server = await serveSlide(fence("classDiagram\n  A <|-- B\n%% step\n  B <|-- C"));
  await expect(server.transformRequest(slidePath)).rejects.toThrow("not classDiagram");
});

it("rejects an empty step", async () => {
  const server = await serveSlide(fence("flowchart LR\n  A-->B\n%% step\n%% step\n  B-->C"));
  await expect(server.transformRequest(slidePath)).rejects.toThrow("step 1 is empty");
});
