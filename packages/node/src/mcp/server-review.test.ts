import { execFile } from "node:child_process";
import { access } from "node:fs/promises";
import { promisify } from "node:util";
import type { Browser } from "playwright-core";
import { PNG } from "pngjs";
import { describe, expect, test } from "vitest";
import { repoPath, skipBrowserTests } from "../dev/server.test-support";
import { createCapture, untilAborted } from "./capture";
import { connect, folderWithDeck, scratch } from "./mcp.test-support";
import { reviewSlide } from "./review";

// One deck build for the images, one for inspect, and a check, each in a CLI child.
const timeout = 60_000;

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

// A click-specific error should leave both neighbouring images intact.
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

test("a cancelled review rejects before starting its browser or waiting on a shared install", async () => {
  const reason = new Error("Review cancelled");
  const signal = AbortSignal.abort(reason);
  const capture = createCapture(await scratch());
  await expect(capture.launchChromium(signal).then((browser) => browser.close())).rejects.toThrow(
    "Review cancelled",
  );
  await expect(untilAborted(Promise.resolve(), signal)).rejects.toThrow("Review cancelled");
});

test("a review reports Chromium still missing when installation leaves the browser cache empty", async () => {
  // Playwright reads its cache path at import time. Isolate that environment in a fresh process.
  const empty = await scratch();
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      "--import",
      "tsx",
      "--conditions=@steamfield/decks/source",
      "--input-type=module",
      "--eval",
      `
      import { createCapture } from "./packages/node/src/mcp/capture.ts";
      const capture = createCapture(process.cwd(), async () => console.log("installing"));
      try {
        const browser = await capture.launchChromium();
        await browser.close();
      } catch (error) {
        console.log(error.message);
      }
    `,
    ],
    { cwd: repoPath(), env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: empty } },
  );
  expect(stdout.trim().split("\n")).toEqual([
    "installing",
    "The browser engine for screenshots and PDFs (Chromium) is still missing after installing it. Restart Claude and try again; if it persists, reinstall the Decks extension.",
  ]);
});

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

  test.each(["cancel", "disconnect"])(
    "handles a %s after the arrival image",
    async (action) => {
      const root = await folderWithDeck(twoClicks);
      await connect(root);
      const capture = createCapture(root);
      const controller = new AbortController();
      const steps: string[] = [];
      let browser: Browser | undefined;
      let previewURL = "";
      let output = "";
      const result = reviewSlide(
        root,
        {
          ...capture,
          async buildForCapture(deck, dir, signal) {
            output = dir;
            await capture.buildForCapture(deck, dir, signal);
          },
          async launchChromium(signal) {
            browser = await capture.launchChromium(signal);
            return browser;
          },
        },
        "talk",
        2,
        controller.signal,
        async (done, _, message) => {
          steps.push(message);
          if (done !== 1) return;
          if (action === "disconnect") return browser?.close();
          browser?.once("context", (context) => {
            context.once("request", (request) => {
              previewURL = request.url();
              controller.abort(new Error("Stopped during click 1"));
            });
          });
        },
      );
      if (action === "cancel") {
        await expect(result).rejects.toThrow("Stopped during click 1");
        expect(steps).toEqual(["Slide 2, click 0 (arrival)"]);
        expect(new URL(previewURL).hostname).toBe("127.0.0.1");
        await expect(fetch(previewURL)).rejects.toThrow();
        await expect(access(output)).rejects.toMatchObject({ code: "ENOENT" });
      } else {
        const { content, isError } = await result;
        expect(isError).toBe(false);
        expect(
          content.map((part) =>
            part.type === "image"
              ? describePng(part.data)
              : part.type === "text"
                ? part.text
                : part.type,
          ),
        ).toEqual([
          "Slide 2, click 0 (arrival):",
          "PNG 1280x720 rgb(255, 0, 0)",
          expect.stringMatching(
            /2 clicks unverified[\s\S]*click 1: .*closed[\s\S]*click 2: .*closed/i,
          ),
        ]);
      }
      expect(browser?.isConnected()).toBe(false);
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
