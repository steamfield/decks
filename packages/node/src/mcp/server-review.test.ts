import { describe, expect, test } from "vitest";
import { skipBrowserTests } from "../dev/server.test-support";
import { connect, folderWithDeck } from "./mcp.test-support";

// One deck build per click, one for inspect, and a check, each in a CLI child.
const timeout = 180_000;

// Overflow shows only at click 1, and the notes cue one click of two.
const twoClicks = {
  "slides/02-reveal.mdx": [
    "# Two reveals",
    '<Step at={1} until={2}><h2 style={{position: "absolute", right: -30}}>Passing headline</h2></Step>',
    "<Step at={2}><p>Final point</p></Step>",
    "<Notes>\n- Open\n\n[click]\n- First\n</Notes>",
  ].join("\n\n"),
};

// Every capture of click 1 logs a console error, which fails `decks shot` and `decks inspect`.
const failsAtClickOne = {
  "slides/02-fails.mdx": [
    "---\nclicks: 2\n---",
    'import { useEffect } from "react";\nimport { useSlide } from "@steamfield/decks";',
    [
      "export function FailsAtClickOne() {",
      "  const { clicks } = useSlide();",
      '  useEffect(() => { if (clicks === 1) console.error("cannot draw click 1"); }, [clicks]);',
      "  return null;",
      "}",
    ].join("\n"),
    "# Fails at one click\n\n<FailsAtClickOne />",
  ].join("\n\n"),
};

/**
 * review_slide's content, each image as its PNG size so the whole result can be compared, and
 * the progress notifications the client received.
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
    (part) => {
      if (part.type !== "image") return part.text;
      const png = Buffer.from(part.data ?? "", "base64");
      return `PNG ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
    },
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
          "PNG 1280x720",
          "Slide 2, click 1:",
          "PNG 1280x720",
          "Slide 2, click 2:",
          "PNG 1280x720",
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
        "PNG 1280x720",
        "Slide 2, click 2:",
        "PNG 1280x720",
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
