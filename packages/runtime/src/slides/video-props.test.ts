import { expect, it } from "vitest";
import { checkVideoProps, type VideoProps } from "./video-props";

// MDX props are untyped at runtime, so a slide can pass what the type forbids.
const untyped = (props: Record<string, unknown>): VideoProps => JSON.parse(JSON.stringify(props));

it("rejects a video with no src, naming what it got", () => {
  expect(() => checkVideoProps(untyped({ label: "Demo" }))).toThrow(
    "Video src must be a non-empty path or URL, got undefined",
  );
  expect(() => checkVideoProps(untyped({ src: " ", label: "Demo" }))).toThrow(
    'Video src must be a non-empty path or URL, got " "',
  );
});

it("accepts a video with a src and a label", () => {
  expect(checkVideoProps({ src: "/clip.mp4", label: "Demo" })).toEqual({
    start: 0,
    end: undefined,
    at: 0,
  });
});
