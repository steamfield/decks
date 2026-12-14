import { expect, it } from "vitest";
import { DeckError } from "../dev/errors";
import { readSlide } from "./slides";

const file = "slides/12-demo.mdx";
const clicks = (source: string) => readSlide(source, file).clicks;

it("counts a video without at as no clicks, since it plays when the slide opens", () => {
  expect(clicks('<Video src="/clip.mp4" label="x" />')).toBe(0);
});

it("counts the at value as the slide's last click", () => {
  expect(clicks('<Video src="/clip.mp4" label="x" at={2} />')).toBe(2);
});

it("takes the larger of a video's at and another step", () => {
  expect(clicks('<Video src="/clip.mp4" at={2} />\n\n<Step at={5} />')).toBe(5);
  expect(clicks('<Video src="/clip.mp4" at={4} />\n\n<Step at={1} />')).toBe(4);
});

it("rejects an at that is not a literal whole number", () => {
  expect(() => clicks('<Video src="/clip.mp4" at={n} />')).toThrow(
    expect.objectContaining({
      constructor: DeckError,
      file,
      message: `${file}:1:1: <Video at={n}>: at must be a literal whole number (at={2}). To compute it, set clicks: in the frontmatter.`,
    }),
  );
});
