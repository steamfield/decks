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

/** review_slide's content, each image as its PNG size so the whole result can be compared. */
async function review(files: Record<string, string>, slide: number) {
  const root = await folderWithDeck(files);
  const { client } = await connect(root);
  const result = await client.callTool({
    name: "review_slide",
    arguments: { deck: "talk", slide },
  });
  const content = (result.content as { type: string; text?: string; data?: string }[]).map(
    (part) => {
      if (part.type !== "image") return part.text;
      const png = Buffer.from(part.data ?? "", "base64");
      return `PNG ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
    },
  );
  return { isError: result.isError === true, content };
}

describe.skipIf(skipBrowserTests)("review_slide", () => {
  test(
    "returns an image at arrival and each click, then the slide's check and layout findings",
    async () => {
      expect(await review(twoClicks, 2)).toEqual({
        isError: true,
        content: [
          "Slide 2, click 0 (arrival):",
          "PNG 1280x720",
          "Slide 2, click 1:",
          "PNG 1280x720",
          "Slide 2, click 2:",
          "PNG 1280x720",
          [
            "Slide 2 (talk/slides/02-reveal.mdx).",
            "Every click was captured.",
            "decks check:\ntalk: notes: talk/slides/02-reveal.mdx has [click] cues for 1 click(s), but the slide has 2",
            'Layout at every click (decks inspect --every-click):\nslide 2 click 1 (02-reveal.mdx): outside by 30px right: h2 "Passing headline"',
          ].join("\n\n"),
        ],
      });
    },
    timeout,
  );

  test(
    "names a click that fails to capture as unverified and returns the others",
    async () => {
      const { isError, content } = await review(failsAtClickOne, 2);
      expect(isError).toBe(true);
      expect(content.slice(0, -1)).toEqual([
        "Slide 2, click 0 (arrival):",
        "PNG 1280x720",
        "Slide 2, click 2:",
        "PNG 1280x720",
      ]);
      expect(content.at(-1)?.split("\n\n")).toEqual([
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

test("reports a slide out of range in screenshot_slide's words", async () => {
  const root = await folderWithDeck({});
  const { call } = await connect(root);
  const screenshot = await call("screenshot_slide", { deck: "talk", slide: 2 });
  expect(screenshot).toEqual({
    isError: true,
    text: expect.stringContaining("Unknown slide 2. Use 1 through 1."),
  });
  expect(await call("review_slide", { deck: "talk", slide: 2 })).toEqual(screenshot);
}, 60_000);
