import { describe, expect, test } from "vitest";
import { skipBrowserTests } from "../dev/server.test-support";
import { connect, folderWithDeck } from "./mcp.test-support";

// Each capture builds the deck in a CLI child.
const timeout = 60_000;

describe("export_deck", () => {
  test(
    "saves an HTML export, reveals it once and returns its path",
    async () => {
      const root = await folderWithDeck({});
      const { call, revealed } = await connect(root);
      const result = await call("export_deck", { deck: "talk" });
      expect(result).toEqual({ isError: false, text: expect.stringContaining("talk.html") });
      expect(revealed).toEqual([expect.stringMatching(/Exports[/\\]talk\.html$/)]);
    },
    timeout,
  );

  test("reports an unknown deck without exporting", async () => {
    const root = await folderWithDeck({});
    const { call, revealed } = await connect(root);
    const result = await call("export_deck", { deck: "missing" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain('Unknown deck "missing"');
    expect(revealed).toEqual([]);
  });
});

describe.skipIf(skipBrowserTests)("screenshot_slide", () => {
  test(
    "returns the slide as a PNG image",
    async () => {
      const root = await folderWithDeck({});
      const { client } = await connect(root);
      const result = await client.callTool({
        name: "screenshot_slide",
        arguments: { deck: "talk", slide: 1 },
      });
      const [image] = result.content as { type: string; data?: string; mimeType?: string }[];
      expect(image?.type).toBe("image");
      expect(image?.mimeType).toBe("image/png");
      expect(
        Buffer.from(image?.data ?? "", "base64")
          .subarray(1, 4)
          .toString(),
      ).toBe("PNG");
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
