import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { expect, it, onTestFinished } from "vitest";
import { runDecks } from "../cli/cli-run.test-support";
import { DeckError } from "../dev/errors";
import { fixture, serve } from "../dev/server.test-support";
import { stepNames } from "./clicks";
import { checkMedia } from "./media-check";

const slide = "slides/03-demo.mdx";

/** A deck folder holding `public/clip.mp4` and a `secret.mp4` that sits beside `public/`. */
async function deckWithClip() {
  const { dir } = await fixture(onTestFinished, {
    "public/clip.mp4": "video",
    "public/media/intro.webm": "video",
    "secret.mp4": "outside public",
  });
  return dir;
}

const builtIns = new Map(Array.from(stepNames, (name) => [name, name]));

/** Runs the plugin over `source` as slide `slides/03-demo.mdx` of the deck at `dir`. */
async function check(dir: string, source: string, motionNames = builtIns) {
  const processor = unified()
    .use(remarkParse)
    .use(remarkMdx)
    .use(checkMedia(dir, () => motionNames));
  await processor.run(processor.parse(source), { path: slide });
}

it("passes a video whose src is a file under public/", async () => {
  const dir = await deckWithClip();
  await expect(check(dir, '<Video src="/clip.mp4" label="x" />')).resolves.toBeUndefined();
  await expect(check(dir, '<Video src="/media/intro.webm" />')).resolves.toBeUndefined();
});

it("fails a missing file with the slide, its line and the path", async () => {
  const dir = await deckWithClip();
  await expect(check(dir, '# Demo\n\n<Video src="/missing.mp4" />')).rejects.toThrow(
    expect.objectContaining({
      constructor: DeckError,
      file: slide,
      loc: expect.objectContaining({ line: 3, column: 1 }),
      message: `${slide}:3:1: <Video src="/missing.mp4">: no file at public/missing.mp4. Put the video in the deck's public/ folder or fix the path.`,
    }),
  );
});

it("fails an inline video, with the column it starts at", async () => {
  const dir = await deckWithClip();
  await expect(check(dir, 'Watch <Video src="/missing.mp4" /> now')).rejects.toThrow(
    expect.objectContaining({
      constructor: DeckError,
      loc: expect.objectContaining({ line: 1, column: 7 }),
    }),
  );
});

it("fails a path that exists only outside public/", async () => {
  const dir = await deckWithClip();
  await expect(check(dir, '<Video src="/../secret.mp4" />')).rejects.toThrow(
    "no file at public/../secret.mp4",
  );
  await expect(check(dir, '<Video src="secret.mp4" />')).rejects.toThrow(
    "no file at public/secret.mp4",
  );
});

it("does not check a remote URL or a src given as an expression", async () => {
  const dir = await deckWithClip();
  await expect(
    check(dir, '<Video src="https://example.com/missing.mp4" />'),
  ).resolves.toBeUndefined();
  await expect(check(dir, "<Video src={clip} />")).resolves.toBeUndefined();
});

it("does not check the src of an element that is not a Video", async () => {
  const dir = await deckWithClip();
  await expect(check(dir, '<img src="/missing.png" />')).resolves.toBeUndefined();
});

it("fails the slide's compile in the dev server, naming the slide and line", async () => {
  const app = await serve({
    "slides/01-first.mdx": '# Demo\n\n<Video src="/missing.mp4" />',
  });
  await expect(app.server.transformRequest("/slides/01-first.mdx")).rejects.toThrow(
    /slides\/01-first\.mdx:3:1: <Video src="\/missing\.mp4">: no file at public\/missing\.mp4/,
  );
});

it("leaves alone a Video the slide or the deck binds to its own component", async () => {
  const dir = await deckWithClip();
  const local = 'import { Video } from "../components/player";\n\n<Video src="intro" />';
  await expect(check(dir, local)).resolves.toBeUndefined();
  const deckOwn = new Map(builtIns);
  deckOwn.delete("Video");
  await expect(check(dir, '<Video src="intro" />', deckOwn)).resolves.toBeUndefined();
});

it("checks a Video imported from the framework under another name", async () => {
  const dir = await deckWithClip();
  const renamed =
    'import { Video as Clip } from "@steamfield/decks";\n\n<Clip src="/missing.mp4" />';
  await expect(check(dir, renamed)).rejects.toThrow("no file at public/missing.mp4");
});

it("decks check reports a missing video file and exits 1", async () => {
  const { dir, put } = await fixture(onTestFinished, { "public/clip.mp4": "video" });
  await put("decks.json", JSON.stringify({ talk: { dir: "." } }));
  await put("slides/01-first.mdx", '# Demo\n\n<Video src="/clip.mp4" label="ok" />');
  await put("slides/02-second.mdx", '# Demo\n\n<Video src="/gone.mp4" label="missing" />');
  const { code, stderr } = await runDecks(dir, ["check"]);
  expect(code).toBe(1);
  expect(stderr.trimEnd().split("\n")).toEqual([
    expect.stringMatching(
      /^talk: media: .*slides\/02-second\.mdx:3:1: <Video src="\/gone\.mp4">: no file at public\/gone\.mp4\./,
    ),
  ]);
});
