import { expect, it } from "vitest";
import { buildBeats } from "./template-build";

it("gives focus two beats, together one, and leaves steps to the template's own rule", () => {
  expect([buildBeats("focus"), buildBeats("together"), buildBeats("steps")]).toEqual([
    2,
    1,
    undefined,
  ]);
});
