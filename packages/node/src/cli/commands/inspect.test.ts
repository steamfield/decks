import { expect, it, onTestFinished } from "vitest";
import { fixture, skipBrowserTests } from "../../dev/server.test-support";
import { runDecks } from "../cli-run.test-support";

const browserTest = it.skipIf(skipBrowserTests);

async function inspect(files: Record<string, string>, flags: string[] = []) {
  const { dir } = await fixture(onTestFinished, files);
  return runDecks(dir, ["inspect", ".", ...flags]);
}

// One deck and one run: building a deck for the browser takes seconds and gigabytes. The canvas is
// shown at half size, so text is outside by half what the slide says; clipping is in slide pixels.
browserTest(
  "reports each visible slide at its last click, in slide and document order, at the size asked for",
  async () => {
    const label = (index: number) =>
      `<p style={{position: "absolute", top: ${40 * index}, right: -${2 * index + 2}}}>Label ${index}</p>`;
    const labels = (count: number) =>
      Array.from({ length: count }, (_, index) => label(index + 1)).join("\n\n");
    const result = await inspect(
      {
        "slides/01-first.mdx":
          '<Step at={2}><h1 style={{position: "absolute", right: -28}}>Final headline</h1></Step>',
        "slides/02-hidden.mdx":
          '---\nhide: true\n---\n\n{(() => { throw new Error("Hidden"); })()}',
        "slides/03-second.mdx": [
          '<h2 className="z" style={{position: "absolute", right: -24}}>First in the document</h2>',
          '<p className="a" style={{position: "absolute", bottom: -36, margin: 0}}>Second in the document</p>',
          '<p className="card" style={{overflow: "hidden", height: 20, lineHeight: "20px"}}>Third in<br />the document</p>',
          '<p className="edge">Off the left edge</p>',
        ].join("\n\n"),
        "slides/04-fit.mdx": "# Fits",
        "slides/05-twelve.mdx": labels(12),
        "slides/06-ten.mdx": labels(10),
        "styles/index.css":
          "@media (width: 960px) and (height: 540px) { .edge { position: absolute; left: -20px; } }",
      },
      ["--width", "960", "--height", "540"],
    );
    const firstTen = (slide: string) =>
      Array.from(
        { length: 10 },
        (_, index) => `${slide}: outside by ${index + 2}px right: p "Label ${index + 1}"`,
      );
    expect(result).toEqual({
      code: 1,
      stdout: [
        'slide 1 (01-first.mdx): outside by 14px right: h1 "Final headline"',
        'slide 2 (03-second.mdx): outside by 12px right: h2.z "First in the document"',
        'slide 2 (03-second.mdx): outside by 18px bottom: p.a "Second in the document"',
        'slide 2 (03-second.mdx): clipped by 20px bottom: p.card "Third in the document"',
        'slide 2 (03-second.mdx): outside by 10px left: p.edge "Off the left edge"',
        ...firstTen("slide 4 (05-twelve.mdx)"),
        "... and 2 more on slide 4",
        ...firstTen("slide 5 (06-ten.mdx)"),
        "27 findings in 4 slides\n",
      ].join("\n"),
      stderr: "",
    });
  },
);

browserTest(
  "reports the requested and actual frames when a slide redirects after a click",
  async () => {
    const result = await inspect(
      {
        "slides/01-first.mdx": "---\nclicks: 1\n---\n\n<Redirect />",
        "slides/02-target.mdx": '<p style={{position: "absolute", right: -20}}>Different slide</p>',
        "components/Redirect.tsx": [
          'import { useLayoutEffect } from "react";',
          'import { useDeck, useSlide } from "@react-decks/runtime";',
          "export function Redirect() {",
          "  const { isActive, clicks } = useSlide();",
          "  const { go } = useDeck();",
          "  useLayoutEffect(() => { if (isActive && clicks === 1) { console.error('Redirected by slide'); go(2); } }, [isActive, clicks, go]);",
          "  return null;",
          "}",
        ].join("\n"),
      },
      ["--every-click"],
    );
    expect(result).toEqual({
      code: 1,
      stdout: "",
      stderr:
        "decks inspect: Cannot capture slide 1 click 1 (01-first.mdx): Expected #/1?clicks=1, but the deck settled at #/2.\nRedirected by slide\n",
    });
  },
);

browserTest("reports a page error raised while measuring the slide", async () => {
  const result = await inspect({
    "slides/01-first.mdx": "<BrokenMeasurement />",
    // Raise a real Chromium pageerror on the geometry read, after the slide has settled.
    "components/BrokenMeasurement.tsx": [
      'import { useLayoutEffect, useRef } from "react";',
      "export function BrokenMeasurement() {",
      "  const ref = useRef(null);",
      "  useLayoutEffect(() => {",
      "    const heading = ref.current;",
      "    const readBounds = heading.getBoundingClientRect.bind(heading);",
      "    heading.getBoundingClientRect = () => {",
      '      queueMicrotask(() => { throw new Error("Broken during measurement"); });',
      "      return readBounds();",
      "    };",
      "    return () => { delete heading.getBoundingClientRect; };",
      "  }, []);",
      '  return <h1 ref={ref} style={{position: "absolute", right: -20}}>Measured headline</h1>;',
      "}",
    ].join("\n"),
  });
  expect(result).toEqual({
    code: 1,
    stdout: "",
    stderr:
      "decks inspect: Cannot capture slide 1 (01-first.mdx): Broken during measurement\nThis page error may come from a mounted neighbor.\n",
  });
});

browserTest("names the neighbour that threw while capturing a healthy slide", async () => {
  const result = await inspect(
    {
      "slides/02-body.mdx": "# Body",
      "slides/03-end.mdx": "<ClosingMessage />",
      "components/ClosingMessage.tsx":
        'export function ClosingMessage(){throw new Error("Missing closing copy")}',
    },
    ["--slide", "2"],
  );
  expect(result.code).toBe(1);
  expect(result.stderr).toContain("02-body.mdx");
  expect(result.stderr.split("\n")[0]).toContain("03-end.mdx");
  expect(result.stderr).toContain("Missing closing copy");
});

browserTest("distinguishes a page exception from a failure in the requested file", async () => {
  const result = await inspect(
    {
      "slides/02-body.mdx": "# Body",
      "slides/03-end.mdx": "<ClosingMessage />",
      "components/ClosingMessage.tsx": `
        import { useEffect } from "react"
        export function ClosingMessage() {
          useEffect(() => { queueMicrotask(() => { throw new Error("Missing closing copy") }) }, [])
          return null
        }
      `,
    },
    ["--slide", "2"],
  );
  expect(result.code).toBe(1);
  expect(result.stderr).toContain("Missing closing copy");
  expect(result.stderr).toContain("mounted neighbor");
});
