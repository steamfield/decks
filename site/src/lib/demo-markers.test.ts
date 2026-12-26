// @vitest-environment node
import { createSatteriMarkdownProcessor, satteriHeadingIdsPlugin } from "@astrojs/markdown-satteri";
import { Window } from "happy-dom";
import { describe, expect, it } from "vitest";
import { dataTemplateNames } from "../data/data-showcase";
import { docsHastPlugins } from "./markdown";

/** Renders Markdown as if it were one of the package guide's pages. */
async function render(markdown: string, page = "themes.md") {
  const processor = await createSatteriMarkdownProcessor({
    hastPlugins: [satteriHeadingIdsPlugin(), ...docsHastPlugins],
  });
  const { code } = await processor.render(markdown, {
    fileURL: new URL(`file:///repo/docs/guide/${page}`),
  });
  const { document } = new Window();
  document.body.innerHTML = code;
  return document;
}

describe("the template gallery marker", () => {
  it("shows every data template's poster, linked to the section of its name", async () => {
    const doc = await render("<!-- demo: template-gallery -->\n", "data-templates.md");
    const links = [...doc.querySelectorAll("ul a")];
    expect(links.map((link) => link.textContent).sort()).toEqual(dataTemplateNames().sort());
    for (const link of links) {
      const name = link.textContent;
      expect(link.getAttribute("href")).toBe(`#${name}`);
      expect(link.querySelector("img")?.getAttribute("src")).toBe(
        `/posters/demos/data-templates/${name}-1280.webp`,
      );
    }
  });

  it("is an error on a page whose demos have no headings of their own", async () => {
    await expect(render("<!-- demo: template-gallery -->\n", "cli.md")).rejects.toThrow(
      /template-gallery needs demos/,
    );
  });
});

describe("the theme switch marker", () => {
  it("shows a poster, links to the deck in each theme and the props its script starts from", async () => {
    const doc = await render("Before.\n\n<!-- demo: theme-switch -->\n\nAfter.\n");
    const tool = doc.querySelector('[data-docs-tool="theme-switch"]');
    expect(tool?.querySelector("img")?.getAttribute("alt")).toBe("A slide in the planes theme");
    expect(
      [...(tool?.querySelectorAll("a") ?? [])].map((link) => [
        link.textContent,
        link.getAttribute("href"),
      ]),
    ).toEqual([
      ["planes", "/d/theme-planes/index.html"],
      ["spot", "/d/theme-spot/index.html"],
    ]);
    const props = JSON.parse(tool?.getAttribute("data-props") ?? "") as {
      builds: { theme: string }[];
    };
    expect(props.builds.map((build) => build.theme)).toEqual(["planes", "spot"]);
  });
});

describe("a marker the site cannot draw", () => {
  it("is an error that names the page and the marker", async () => {
    await expect(render("<!-- demo: no-such-tool -->\n")).rejects.toThrow(
      /themes\.md: unknown marker <!-- demo: no-such-tool -->/,
    );
  });

  it("is an error when a page has it twice", async () => {
    await expect(
      render("<!-- demo: theme-switch -->\n\ntext\n\n<!-- demo: theme-switch -->\n"),
    ).rejects.toThrow(/themes\.md: <!-- demo: theme-switch --> is on the page twice/);
  });

  it("leaves other comments and a marker shown as code alone", async () => {
    const doc = await render("<!-- a note -->\n\n`<!-- demo: theme-switch -->`\n");
    expect(doc.querySelector("[data-docs-tool]")).toBeNull();
    expect(doc.querySelector("code")?.textContent).toBe("<!-- demo: theme-switch -->");
  });
});
