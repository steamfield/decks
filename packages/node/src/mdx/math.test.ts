import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { fixture, renderSlide, testServer, testVite } from "../dev/server.test-support";
import { build, loadDeck } from "../index";
import { slideRemarkPlugins } from "./math";
import { renderNotes } from "./notes";
import { readSlide } from "./slides";

const slidePath = "/slides/01-first.mdx";

function deckConfig(options: string, prelude = "") {
  return `${prelude}\nexport default { title: "Math deck", vite: ${JSON.stringify(testVite)}, ${options} };`;
}

/** The slide executed from a deck on a Vite server that is never listened on. */
async function compile(
  slide: string,
  options = "math: true",
  prelude = "",
  components: Record<string, string> = {},
) {
  const deck = await fixture(onTestFinished, {
    "deck.config.ts": deckConfig(options, prelude),
    "slides/01-first.mdx": slide,
  });
  const server = await testServer(await loadDeck(deck.dir));
  return renderSlide(server, slidePath, components);
}

const classes = (element: { props: Record<string, unknown> }) =>
  Array.isArray(element.props.className) ? element.props.className : [element.props.className];

it("compiles $$ on their own lines to KaTeX display markup holding the TeX source", async () => {
  const slide = await compile("# Euler\n\n$$\ne^{i\\pi}+1=0\n$$");
  const [equation] = slide.elements("math");
  expect(equation?.props.display).toBe("block");
  const [source] = slide.elements("annotation");
  expect(source?.props.encoding).toBe("application/x-tex");
  expect(source?.props.children).toBe("e^{i\\pi}+1=0");
});

it("treats a paragraph holding only $$E=mc^2$$ as display math", async () => {
  const slide = await compile("$$E=mc^2$$");
  expect(slide.elements("math").map((element) => element.props.display)).toEqual(["block"]);
});

it("compiles $$x^2$$ inside a paragraph to inline math", async () => {
  const slide = await compile("Area is $$x^2$$ here.");
  expect(slide.elements("math").map((element) => element.props.display)).toEqual([undefined]);
  expect(slide.elements("annotation").map((element) => element.props.children)).toEqual(["x^2"]);
  expect(slide.text).toContain("Area is");
  expect(slide.text).toContain("here.");
});

it("keeps single dollar signs in prices as text", async () => {
  const slide = await compile("Revenue went from $4.2M to $6M.");
  expect(slide.elements("math")).toEqual([]);
  expect(slide.text).toContain("Revenue went from $4.2M to $6M.");
});

it("leaves $$x^2$$ as literal text without math: true", async () => {
  const slide = await compile("Area is $$x^2$$ here.", "");
  expect(slide.elements("math")).toEqual([]);
  expect(slide.text).toContain("Area is $$x^2$$ here.");
});

it("compiles braces in TeX, and the click count and notes of that slide read them", async () => {
  const source =
    "# Ratio\n\n<Step at={2}>Shown late</Step>\n\n$$\\frac{a}{b}$$\n\n<Notes>Say $$\\frac{a}{b}$$ aloud.</Notes>";
  const slide = await compile(source, "math: true", "", { Step: "step" });
  expect(slide.elements("annotation").map((element) => element.props.children)).toEqual([
    "\\frac{a}{b}",
  ]);
  const plugins = slideRemarkPlugins({ title: "Math deck", math: true });
  expect(readSlide(source, "slides/01-first.mdx", undefined, undefined, plugins).clicks).toBe(2);
  const notes = await renderNotes(source, "slides/01-first.mdx", plugins);
  expect(notes?.[0]?.html).toContain("$$\\frac{a}{b}$$");
});

it("renders an invalid expression as KaTeX's error with the source, without failing the slide", async () => {
  const slide = await compile("# Still here\n\n$$\\frac{a$$");
  const [failure] = slide
    .elements("span")
    .filter((element) => classes(element).includes("katex-error"));
  expect(String(failure?.props.title)).toContain("KaTeX parse error");
  expect(slide.text).toContain("\\frac{a");
  expect(slide.text).toContain("Still here");
});

it.each(['"yes"', "1"])("rejects math: %s as a config error naming math", async (value) => {
  const { dir } = await fixture(onTestFinished, { "deck.config.ts": deckConfig(`math: ${value}`) });
  await expect(loadDeck(dir)).rejects.toThrow("math");
});

const deckPlugins = `
const sawMath = (tree) => JSON.stringify(tree).match(/"type":"math"/g)?.length ?? 0;
const remarkAfterMath = () => (tree) => {
  tree.children.push({ type: "paragraph", children: [{ type: "text", value: "remark saw " + sawMath(tree) + " display math nodes" }] });
};
const rehypeAfterKatex = () => (tree) => {
  const katex = JSON.stringify(tree).includes("katex-html");
  tree.children.push({ type: "element", tagName: "p", properties: {}, children: [{ type: "text", value: "rehype saw katex " + katex }] });
};`;

it("runs a deck's remark and rehype plugins after math and KaTeX", async () => {
  const slide = await compile(
    "$$x^2$$",
    "math: true, mdx: { remarkPlugins: [remarkAfterMath], rehypePlugins: [rehypeAfterKatex] }",
    deckPlugins,
  );
  expect(slide.text).toContain("remark saw 1 display math nodes");
  expect(slide.text).toContain("rehype saw katex true");
});

it("builds KaTeX markup and its stylesheet into the deck", async () => {
  const { dir } = await fixture(onTestFinished, {
    "deck.config.ts": deckConfig("math: true"),
    "slides/01-first.mdx": "# Pythagoras\n\n$$\nx^2+y^2=z^2\n$$",
  });
  const outDir = join(dir, "site");
  await build(await loadDeck(dir), { outDir });
  const assets = await readdir(join(outDir, "assets"));
  const read = (extension: string) =>
    Promise.all(
      assets
        .filter((file) => file.endsWith(extension))
        .map((file) => readFile(join(outDir, "assets", file), "utf8")),
    ).then((texts) => texts.join("\n"));
  const code = await read(".js");
  expect(code).toContain("katex-display");
  expect(code).toContain("x^2+y^2=z^2");
  expect(await read(".css")).toContain(".katex");
});
