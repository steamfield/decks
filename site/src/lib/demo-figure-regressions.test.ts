// @vitest-environment node
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { describe, expect, it } from "vitest";
import { docsHastPlugins, docsShikiTransformers } from "./markdown";

const PAGE = new URL("file:///repo/docs/guide/motion.md");

async function renderPage(markdown: string) {
  const processor = await createSatteriMarkdownProcessor({
    hastPlugins: docsHastPlugins,
    syntaxHighlight: "shiki",
    shikiConfig: { theme: "github-dark", transformers: docsShikiTransformers },
  });
  return processor.render(markdown, { fileURL: PAGE });
}

const fence = (demo: string, label: string) =>
  `\`\`\`mdx demo="${demo}" option="transition: ${label}"\nx\n\`\`\`\n`;

describe("an option group's error", () => {
  it.each([
    ["one option", fence("guide-demos/push", "push"), 'option="transition: push"'],
    [
      "a repeated label",
      `${fence("guide-demos/push", "push")}\n${fence("guide-demos/cube", "push")}`,
      'option="transition: push"',
    ],
    [
      "two decks",
      `${fence("guide-demos/push", "push")}\n${fence("data-templates/slope", "slope")}`,
      'option="transition: slope"',
    ],
  ])("names the page and the attribute for %s", async (_case, markdown, attribute) => {
    await expect(renderPage(markdown)).rejects.toThrow(`motion.md: ${attribute}`);
  });
});
