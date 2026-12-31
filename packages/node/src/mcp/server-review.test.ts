import { writeFileSync } from "node:fs";
import { access } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Browser } from "playwright-core";
import { PNG } from "pngjs";
import { describe, expect, test } from "vitest";
import { runDecks } from "../cli/cli-run.test-support";
import { DeckError } from "../dev/errors";
import { skipBrowserTests } from "../dev/server.test-support";
import { createCapture } from "./capture";
import { connect, folderWithDeck } from "./mcp.test-support";
import { reviewSlide } from "./review";

/** A build, a check and an inspect, each in a CLI child: about three times what they take on CI. */
const fullReview = 120_000;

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

function described({ content, isError }: CallToolResult) {
  return {
    isError: isError === true,
    content: content.map((part) => {
      if (part.type === "image") return describePng(part.data);
      return part.type === "text" ? part.text : part.type;
    }),
  };
}

/**
 * Calls review_slide as Claude does: every CLI command is a child process.
 * @param onFirstImage - Called with the decks folder while the later clicks are still to come.
 */
async function reviewAsClient(files: Record<string, string>, onFirstImage: (root: string) => void) {
  const root = await folderWithDeck(files);
  const { client } = await connect(root);
  const progress: string[] = [];
  const result = await client.callTool(
    { name: "review_slide", arguments: { deck: "talk", slide: 2 } },
    undefined,
    {
      timeout: fullReview, // The client gives up after 60 s by default.
      onprogress: (step) => {
        progress.push(`${step.progress}/${step.total} ${step.message}`);
        if (step.progress === 1) onFirstImage(root);
      },
    },
  );
  return { ...described(result as CallToolResult), progress };
}

/**
 * The server's captures with the build and inspect run in this process, by the same CLI. How a
 * review handles a failure doesn't depend on a child, and each one takes seconds to start.
 */
function captureInProcess(root: string) {
  const capture = createCapture(root);
  const used: { browser?: Browser; outDir: string } = { outDir: "" };
  return {
    used,
    capture: {
      ...capture,
      async buildForCapture(deck: string, outDir: string) {
        used.outDir = outDir;
        const built = await runDecks(root, ["build", deck, "--out", outDir, "--base", "./"]);
        if (built.code !== 0) throw new DeckError(built.stderr.trim());
      },
      async launchChromium(signal?: AbortSignal) {
        used.browser = await capture.launchChromium(signal);
        return used.browser;
      },
      async inspectSlide(deck: string, slide: number, outDir: string) {
        const args = ["inspect", deck, "--slide", `${slide}`, "--every-click", "--built", outDir];
        const { code, stdout, stderr } = await runDecks(root, args);
        return { code: Number(code), output: stdout + stderr };
      },
    },
  };
}

async function reviewInProcess(files: Record<string, string>) {
  const root = await folderWithDeck(files);
  await connect(root);
  const progress: string[] = [];
  const result = await reviewSlide(
    root,
    captureInProcess(root).capture,
    "talk",
    2,
    new AbortController().signal,
    async (done, total, message) => {
      progress.push(`${done}/${total} ${message}`);
    },
  );
  return { ...described(result), progress };
}

// Whichever test runs first also loads Vite, which is most of its time.
describe.skipIf(skipBrowserTests)("review_slide", { timeout: 60_000 }, () => {
  test("keeps the frame for broken images", async ({ onTestFinished }) => {
    const server = createServer((_, response) => response.writeHead(404).end());
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    onTestFinished(() => new Promise<void>((done) => server.close(() => done())));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Expected a TCP port");
    const remote = `http://127.0.0.1:${address.port}/remote.svg`;
    const { isError, content } = await reviewInProcess({
      "slides/02-map.mdx": `<img src="/missing.svg" alt="Route map" />\n\n<img hidden src="/hidden.svg" alt="Hidden map" />\n\n<img src="${remote}" alt="" />`,
    });
    expect(isError).toBe(false);
    expect(content).toEqual([
      "Slide 2, click 0 (arrival):",
      expect.stringMatching(/^PNG /),
      expect.stringMatching(/^2 problems\.[\s\S]*slide 2 click 0 .*missing\.svg[\s\S]*remote\.svg/),
    ]);
  });

  test("returns an image at arrival and each click, then the findings of the same build, reporting each step", {
    timeout: fullReview,
  }, async () => {
    // The headline is moved back onto the slide once the pictures are being taken.
    const fixed = twoClicks["slides/02-reveal.mdx"].replace("right: -30", "right: 0");
    const fixHeadline = (root: string) =>
      writeFileSync(join(root, "talk/slides/02-reveal.mdx"), fixed);
    expect(await reviewAsClient(twoClicks, fixHeadline)).toEqual({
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
  });

  test("names a click that fails to capture as unverified and returns the others", async () => {
    const { isError, content } = await reviewInProcess(failsAtClickOne);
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
  });

  test.each(["cancel", "disconnect"])("handles a %s after the arrival image", async (action) => {
    const root = await folderWithDeck(twoClicks);
    await connect(root);
    const { capture, used } = captureInProcess(root);
    const controller = new AbortController();
    const steps: string[] = [];
    let previewURL = "";
    const result = reviewSlide(
      root,
      capture,
      "talk",
      2,
      controller.signal,
      async (done, _, message) => {
        steps.push(message);
        if (done !== 1) return;
        if (action === "disconnect") return used.browser?.close();
        used.browser?.once("context", (context) => {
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
      await expect(access(used.outDir)).rejects.toMatchObject({ code: "ENOENT" });
    } else {
      const { content, isError } = described(await result);
      expect(isError).toBe(false);
      expect(content).toEqual([
        "Slide 2, click 0 (arrival):",
        "PNG 1280x720 rgb(255, 0, 0)",
        expect.stringMatching(
          /2 clicks unverified[\s\S]*click 1: .*closed[\s\S]*click 2: .*closed/i,
        ),
      ]);
    }
    expect(used.browser?.isConnected()).toBe(false);
  });

  test("names every click unverified with the build's error when the deck cannot build", async () => {
    const { isError, content, progress } = await reviewInProcess(unbuildable);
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
      'decks build: talk/slides/02-broken.mdx: cannot find "./missing-chart". Check the path.';
    expect(report).toContain(`Unverified, no image:\nclick 0 (arrival): ${cause}`);
    expect(report).toContain(`\nclick 1: ${cause}`);
    expect(report).toContain(`decks inspect --every-click did not finish: ${cause}`);
  });
});
