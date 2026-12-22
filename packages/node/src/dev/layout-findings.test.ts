import { formatHash } from "@react-decks/core";
import { describe, expect, it } from "vitest";
import { waitForCapture } from "./browser";
import { slides } from "./capture-decks.test-support";
import { layoutFindings } from "./layout-findings";
import { captureFixture, skipBrowserTests } from "./server.test-support";

describe.skipIf(skipBrowserTests)("layout findings", () => {
  const open = captureFixture("layout");
  it.each(slides)("$name", async ({ slide, findings }) => {
    const hash = formatHash({ view: "play", slide, click: 0 });
    const capture = await open(`?motion=instant${hash}`);
    try {
      await waitForCapture(capture.page);
      expect(await layoutFindings(capture.page, slide, hash)).toEqual(findings);
      expect(capture.errors).toEqual([]);
    } finally {
      await capture.close();
    }
  });
});
