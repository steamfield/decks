import { PNG } from "pngjs";
import { describe, expect, test } from "vitest";
import { skipBrowserTests } from "../dev/server.test-support";
import { connect, folderWithDeck } from "./mcp.test-support";

// One deck build for the images, one for inspect, and a check, each in a CLI child.
const timeout = 60_000;

/**
 * MDX for a square in the slide's bottom-left corner coloured by the rendered click, so each
 * image shows which click it captured.
 */
const clickMark = [
  'import { useSlide } from "@steamfield/decks";',
  [
    'export const markColours = ["rgb(255, 0, 0)", "rgb(0, 160, 0)", "rgb(0, 0, 255)"];',
    "export function ClickMark() {",
    "  const { clicks } = useSlide();",
    '  return <div style={{position: "absolute", left: 0, bottom: 0, width: 120, height: 120, background: markColours[clicks]}} />;',
    "}",
  ].join("\n"),
];

// Overflow shows only at click 1, and the notes cue one click of two.
const twoClicks = {
  "slides/02-reveal.mdx": [
    ...clickMark,
    "# Two reveals\n\n<ClickMark />",
    '<Step at={1} until={2}><h2 style={{position: "absolute", right: -30}}>Passing headline</h2></Step>',
    "<Step at={2}><p>Final point</p></Step>",
    "<Notes>\n- Open\n\n[click]\n- First\n</Notes>",
  ].join("\n\n"),
};

// Every capture of click 1 logs a console error, which fails `decks shot` and `decks inspect`.
const failsAtClickOne = {
  "slides/02-fails.mdx": [
    "---\nclicks: 2\n---",
    ...clickMark,
    'import { useEffect } from "react";',
    [
      "export function FailsAtClickOne() {",
      "  const { clicks } = useSlide();",
      '  useEffect(() => { if (clicks === 1) console.error("cannot draw click 1"); }, [clicks]);',
      "  return null;",
      "}",
    ].join("\n"),
    "# Fails at one click\n\n<FailsAtClickOne />\n\n<ClickMark />",
  ].join("\n\n"),
};

// The deck cannot build, so no click can be captured; check still reads the files.
const unbuildable = {
  "slides/02-broken.mdx": [
    "---\nclicks: 1\n---",
    'import { Chart } from "./missing-chart";',
    "# Broken import\n\n<Chart />",
  ].join("\n\n"),
};

/** An image as its size and the colour of its click mark, so a whole result can be compared. */
function describePng(data: string) {
  const png = PNG.sync.read(Buffer.from(data, "base64"));
  // Inside the mark at any canvas scale: 20px in from the image's bottom-left corner.
  const at = (png.height - 20) * png.width * 4 + 20 * 4;
  const [red, green, blue] = png.data.subarray(at, at + 3);
  return `PNG ${png.width}x${png.height} rgb(${red}, ${green}, ${blue})`;
}

/**
 * review_slide's content, each image described by describePng, and the progress notifications
 * the client received.
 */
async function review(files: Record<string, string>, slide: number) {
  const root = await folderWithDeck(files);
  const { client } = await connect(root);
  const progress: string[] = [];
  const result = await client.callTool(
    { name: "review_slide", arguments: { deck: "talk", slide } },
    undefined,
    { onprogress: (step) => progress.push(`${step.progress}/${step.total} ${step.message}`) },
  );
  const content = (result.content as { type: string; text?: string; data?: string }[]).map(
    (part) => (part.type === "image" ? describePng(part.data ?? "") : part.text),
  );
  return { isError: result.isError === true, content, progress };
}

describe.skipIf(skipBrowserTests)("review_slide", () => {
  test(
    "returns an image at arrival and each click, then the slide's findings, reporting each step",
    async () => {
      expect(await review(twoClicks, 2)).toEqual({
        isError: false,
        content: [
          "Slide 2, click 0 (arrival):",
          "PNG 1280x720 rgb(255, 0, 0)",
          "Slide 2, click 1:",
          "PNG 1280x720 rgb(0, 160, 0)",
          "Slide 2, click 2:",
          "PNG 1280x720 rgb(0, 0, 255)",
          [
            "2 problems.",
            "Slide 2 (talk/slides/02-reveal.mdx).",
            "Every click was captured.",
            "decks check:\ntalk: notes: talk/slides/02-reveal.mdx has [click] cues for 1 click(s), but the slide has 2",
            'Layout at every click (decks inspect --every-click):\nslide 2 click 1 (02-reveal.mdx): outside by 30px right: h2 "Passing headline"',
          ].join("\n\n"),
        ],
        progress: [
          "1/5 Slide 2, click 0 (arrival)",
          "2/5 Slide 2, click 1",
          "3/5 Slide 2, click 2",
          "4/5 decks check",
          "5/5 decks inspect --every-click",
        ],
      });
    },
    timeout,
  );

  test(
    "names a click that fails to capture as unverified and returns the others",
    async () => {
      const { isError, content } = await review(failsAtClickOne, 2);
      expect(isError).toBe(false);
      expect(content.slice(0, -1)).toEqual([
        "Slide 2, click 0 (arrival):",
        "PNG 1280x720 rgb(255, 0, 0)",
        "Slide 2, click 2:",
        "PNG 1280x720 rgb(0, 0, 255)",
      ]);
      expect(content.at(-1)?.split("\n\n")).toEqual([
        "0 problems, 1 click unverified, layout unverified.",
        "Slide 2 (talk/slides/02-fails.mdx).",
        expect.stringMatching(/^Unverified, no image:\nclick 1: .*cannot draw click 1$/),
        "decks check: nothing on this slide.",
        expect.stringMatching(
          /^Unverified, layout at every click: decks inspect --every-click did not finish: .*Cannot capture slide 2 click 1 \(02-fails\.mdx\): cannot draw click 1/,
        ),
      ]);
    },
    timeout,
  );

  test(
    "names every click unverified with the build's error when the deck cannot build",
    async () => {
      const { isError, content, progress } = await review(unbuildable, 2);
      expect({ isError, progress }).toEqual({
        isError: true,
        progress: [
          "1/4 Slide 2, click 0 (arrival)",
          "2/4 Slide 2, click 1",
          "3/4 decks check",
          "4/4 decks inspect --every-click",
        ],
      });
      expect(content).toEqual([expect.any(String)]);
      const report = String(content[0]);
      const [verdict, file] = report.split("\n\n");
      expect([verdict, file]).toEqual([
        "0 problems, 2 clicks unverified, layout unverified.",
        "Slide 2 (talk/slides/02-broken.mdx).",
      ]);
      // Each click names the build's own error, not a generic failure.
      const cause =
        "decks build: Build failed with 1 error:\n\n[UNRESOLVED_IMPORT] Could not resolve './missing-chart'";
      expect(report).toContain(`Unverified, no image:\nclick 0 (arrival): ${cause}`);
      expect(report).toContain(`\nclick 1: ${cause}`);
    },
    timeout,
  );
});

test("refuses a slide out of range in screenshot_slide's words", async () => {
  const root = await folderWithDeck({});
  const { call } = await connect(root);
  const sentence = "Unknown slide 2. Use 1 through 1.";
  expect(await call("screenshot_slide", { deck: "talk", slide: 2 })).toEqual({
    isError: true,
    text: expect.stringContaining(sentence),
  });
  expect(await call("review_slide", { deck: "talk", slide: 2 })).toEqual({
    isError: true,
    text: sentence,
  });
}, 60_000);
