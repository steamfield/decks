// @vitest-environment node
import { createSatteriMarkdownProcessor, satteriHeadingIdsPlugin } from "@astrojs/markdown-satteri";
import { Window } from "happy-dom";
import { describe, expect, it } from "vitest";
import type { ChoicePlayer } from "../data/demo-examples";
import { parseOption } from "../data/guide-demos";
import { docsHastPlugins, docsShikiTransformers } from "./markdown";

async function render(markdown: string) {
  const processor = await createSatteriMarkdownProcessor({
    hastPlugins: [satteriHeadingIdsPlugin(), ...docsHastPlugins],
    syntaxHighlight: "shiki",
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      transformers: docsShikiTransformers,
    },
  });
  const { code } = await processor.render(markdown);
  const { document } = new Window();
  document.body.innerHTML = code;
  return document;
}

/** A guide fence for one slide transition, as docs/guide/motion.md writes them. */
const fence = (name: string, option?: string) =>
  `\`\`\`mdx demo="guide-demos/${name}-from..${name}"${option === undefined ? "" : ` option="${option}"`}\n---\ntransition: ${name}\n---\n\`\`\`\n`;

const text = (elements: Iterable<{ textContent: string | null }>) =>
  [...elements].map((element) => element.textContent?.trim());

describe("a fence's option attribute", () => {
  it("reads the legend before the first colon and the label after it", () => {
    expect(parseOption('demo="d/a" option="transition: push"')).toEqual({
      legend: "transition",
      label: "push",
    });
    expect(parseOption('option="ratio: 16:9"')).toEqual({ legend: "ratio", label: "16:9" });
    expect(parseOption('demo="d/a"')).toBeNull();
    expect(parseOption(undefined)).toBeNull();
  });

  it.each(["", "push", ": push", "transition:"])("rejects option=%j and quotes it", (value) => {
    expect(() => parseOption(`demo="d/a" option="${value}"`)).toThrow(`option="${value}"`);
  });
});

describe("adjacent demos that share an option", () => {
  it("become one figure with a radio per option, one stage and each option's code", async () => {
    const doc = await render(
      `${fence("push", "transition: push")}\n${fence("cube", "transition: cube")}`,
    );
    const figures = doc.querySelectorAll("figure.deck-demo");
    expect(figures).toHaveLength(1);
    const figure = figures[0];
    expect(figure?.getAttribute("data-deck-demo")).toBe("choice");
    expect(text(figure?.querySelectorAll("fieldset legend") ?? [])).toEqual(["transition"]);
    expect(text(figure?.querySelectorAll("fieldset label") ?? [])).toEqual(["push", "cube"]);
    const radios = [...(figure?.querySelectorAll('input[type="radio"]') ?? [])];
    expect(radios.map((radio) => radio.hasAttribute("checked"))).toEqual([true, false]);
    expect(new Set(radios.map((radio) => radio.getAttribute("name"))).size).toBe(1);

    const stages = figure?.querySelectorAll("[data-deck-demo-player]") ?? [];
    expect(stages).toHaveLength(1);
    expect(stages[0]?.querySelector("img")?.getAttribute("src")).toBe(
      "/posters/demos/guide-demos/push-from--push-1280.webp",
    );
    const player = JSON.parse(
      stages[0]?.getAttribute("data-deck-demo-player") ?? "",
    ) as ChoicePlayer;
    expect(player.legend).toBe("transition");
    expect(
      player.options.map(({ label, player: { kind, example } }) => [
        label,
        kind,
        example.poster?.base,
      ]),
    ).toEqual([
      ["push", "range", "/posters/demos/guide-demos/push-from--push"],
      ["cube", "range", "/posters/demos/guide-demos/cube-from--cube"],
    ]);

    const options = [...(figure?.querySelectorAll("[data-demo-option]") ?? [])];
    expect(options.map((option) => option.getAttribute("data-demo-option"))).toEqual([
      "push",
      "cube",
    ]);
    expect(options.map((option) => option.hasAttribute("data-selected"))).toEqual([true, false]);
    expect(options.map((option) => option.querySelector("pre")?.textContent)).toEqual([
      expect.stringContaining("transition: push"),
      expect.stringContaining("transition: cube"),
    ]);
    // Without JavaScript every option shows, so each block of code says which one it is.
    expect(options.map((option) => option.querySelector(".no-js-only")?.textContent)).toEqual([
      "push",
      "cube",
    ]);
  });

  it("links the first option's slide, and holds each option's own link for the script", async () => {
    const doc = await render(
      `${fence("push", "transition: push")}\n${fence("cube", "transition: cube")}`,
    );
    const hrefs = [...doc.querySelectorAll("[data-demo-option]")].map((option) =>
      option.getAttribute("data-demo-href"),
    );
    expect(hrefs).toEqual([
      expect.stringMatching(/^\/d\/guide-demos\/#\/\d+$/),
      expect.stringMatching(/^\/d\/guide-demos\/#\/\d+$/),
    ]);
    expect(hrefs[0]).not.toBe(hrefs[1]);
    expect(doc.querySelector("figure.deck-demo > figcaption a")?.getAttribute("href")).toBe(
      hrefs[0],
    );
  });

  it("keep a copy button and a distinct id for each option's code", async () => {
    const doc = await render(
      `${fence("push", "transition: push")}\n${fence("cube", "transition: cube")}`,
    );
    const ids = [...doc.querySelectorAll("[data-demo-option] pre")].map((pre) => pre.id);
    expect(new Set(ids).size).toBe(2);
    expect(
      [...doc.querySelectorAll("[data-demo-option] button[data-copy-command]")].map((button) =>
        button.getAttribute("aria-controls"),
      ),
    ).toEqual(ids);
  });

  it("end at prose and at another legend, and two groups on a page keep separate radios", async () => {
    const doc = await render(
      [
        fence("push", "transition: push"),
        fence("cube", "transition: cube"),
        "Some prose.\n",
        fence("iris", "transition: iris"),
        fence("wipe", "transition: wipe"),
        fence("fade", "other: fade"),
        fence("cut", "other: cut"),
      ].join("\n"),
    );
    const figures = [...doc.querySelectorAll('figure[data-deck-demo="choice"]')];
    expect(figures.map((figure) => text(figure.querySelectorAll("label")))).toEqual([
      ["push", "cube"],
      ["iris", "wipe"],
      ["fade", "cut"],
    ]);
    const names = figures.map((figure) => figure.querySelector("input")?.getAttribute("name"));
    expect(new Set(names).size).toBe(3);
  });

  it("leave a demo with no option beside them as its own figure", async () => {
    const doc = await render(
      [fence("push", "transition: push"), fence("cube", "transition: cube"), fence("iris")].join(
        "\n",
      ),
    );
    expect(
      [...doc.querySelectorAll("figure.deck-demo")].map((figure) =>
        figure.getAttribute("data-deck-demo"),
      ),
    ).toEqual(["choice", "range"]);
  });
});

describe("an option group the page cannot render", () => {
  it("rejects a legend with one option", async () => {
    await expect(render(fence("push", "transition: push"))).rejects.toThrow(/transition.*push/);
  });

  it("rejects a repeated label", async () => {
    await expect(
      render(`${fence("push", "transition: push")}\n${fence("cube", "transition: push")}`),
    ).rejects.toThrow(/transition: push/);
  });

  it("rejects options from two decks, naming both", async () => {
    const other = '```mdx demo="data-templates/slope" option="transition: slope"\nx\n```\n';
    await expect(render(`${fence("push", "transition: push")}\n${other}`)).rejects.toThrow(
      /guide-demos.*data-templates/,
    );
  });

  it("rejects an option on a reel and on a fence with no demo", async () => {
    await expect(
      render('```mdx demo="building-for-agents" option="deck: agents"\n```\n'),
    ).rejects.toThrow(/option="deck: agents"/);
    await expect(render('```mdx option="transition: push"\nx\n```\n')).rejects.toThrow(
      /option="transition: push"/,
    );
  });
});

describe("a fence's lines attribute", () => {
  const step = (attributes: string) => `\`\`\`mdx ${attributes}\none\ntwo\n\`\`\`\n`;

  it("needs one entry for each step the demo was recorded at", async () => {
    await expect(render(step('demo="guide-demos/step" lines="|1"'))).rejects.toThrow(
      'demo="guide-demos/step": lines has 2 entries, and the demo has 3 steps',
    );
    const doc = await render(step('demo="guide-demos/step" lines="|1|2"'));
    expect(text(doc.querySelectorAll("[data-steps]"))).toEqual(["one", "two"]);
  });

  it("is held to the same count on each option of a choice", async () => {
    const center = step('demo="guide-demos/layout-center" option="layout: Center" lines="|1"');
    const cover = step('demo="guide-demos/layout-cover" option="layout: Cover" lines="|1|2"');
    await expect(render(`${center}\n${cover}`)).rejects.toThrow(
      'demo="guide-demos/layout-cover": lines has 3 entries, and the demo has 2 steps',
    );
  });

  it.each(['lines="|1"', 'demo="building-for-agents" lines="|1"'])(
    "is rejected without a slide range: %s",
    async (attributes) => {
      await expect(render(step(attributes))).rejects.toThrow(`${attributes}: lines needs a demo=`);
    },
  );
});
