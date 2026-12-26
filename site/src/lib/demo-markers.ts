// Guide comments the site draws: `<!-- demo: template-gallery -->` becomes a grid of the page's
// own demo posters, and a tool's marker becomes its still picture and a sentence, which
// src/scripts/docs-tools.ts replaces with the working tool. In plain Markdown a marker shows
// nothing, so the text around it has to stand alone.
import { defineHastPlugin, type HastPluginEntry } from "satteri";
import { demoPlayer } from "../data/demo-examples";
import { guideDemos, guideSource } from "../data/guide-demos";
import { loadThemeSwitch } from "../data/theme-switch";
import { posterPicture } from "./demo-poster";
import { demoMarker } from "./guide";
import { el, type HastElement, text } from "./hast";

/** A gallery tile's width: two across on a phone, four in the docs column. */
const TILE_SIZES = "(min-width: 1024px) 200px, 50vw";

/** The page's templates by picture: each demo under a heading of its own name, in page order. */
function templateGallery(page: string): HastElement {
  const source = guideSource(page);
  const tiles = guideDemos().filter(
    (demo) => demo.page === page && source.includes(`\n### \`${demo.first}\`\n`),
  );
  if (tiles.length === 0)
    throw new Error("template-gallery needs demos that sit under a heading of their own name");
  return el("ul", { className: ["template-gallery", "not-prose"] }, [
    ...tiles.map((demo) =>
      el("li", {}, [
        el("a", { href: `#${demo.first}` }, [
          posterPicture(demoPlayer(demo).example.poster, "", TILE_SIZES),
          el("code", {}, [text(demo.first)]),
        ]),
      ]),
    ),
  ]);
}

/** A tool's place on the page: what shows until its script has it, and the props it starts from. */
const toolSlot = (name: string, props: unknown, still: HastElement[]) =>
  el(
    "div",
    {
      className: ["docs-tool", "not-prose"],
      dataDocsTool: name,
      dataProps: JSON.stringify(props),
    },
    still,
  );

/** One deck in every theme, with a link to each build. */
function themeSwitch(): HastElement {
  const data = loadThemeSwitch();
  const [first] = data.builds;
  if (!first) throw new Error("theme-switch has no theme to show");
  return toolSlot("theme-switch", data, [
    posterPicture(first.poster, `A slide in the ${first.theme} theme`),
    el("p", {}, [
      text("Open the same deck in "),
      ...data.builds.flatMap(({ theme, src }, index) => [
        ...(index > 0 ? [text(index === data.builds.length - 1 ? " or " : ", ")] : []),
        el("a", { href: src, target: "_blank", rel: "noopener" }, [text(theme)]),
      ]),
      text("."),
    ]),
  ]);
}

/** A deck in a window the reader resizes; it opens on the cover of the first theme's sample deck. */
function canvasFit(): HastElement {
  const [build] = loadThemeSwitch().builds;
  if (!build) throw new Error("canvas-fit has no deck to show");
  return toolSlot("canvas-fit", { src: build.src, poster: build.poster }, [
    posterPicture(build.poster, "A slide that fills a 16:9 window"),
    el("p", {}, [
      el("a", { href: build.src, target: "_blank", rel: "noopener" }, [text("Open this deck")]),
      text("and resize the window to see its canvas follow."),
    ]),
  ]);
}

/** The motion curves, drawn; without the tool a sentence sums up the token table above the marker. */
const motionCurve = () =>
  toolSlot("motion-curve", {}, [
    el("p", {}, [
      text(
        "soft passes its mark slightly and settles, land stops on it, and heavy picks up more slowly. The table above lists every curve.",
      ),
    ]),
  ]);

const MARKERS: Record<string, (page: string) => HastElement> = {
  "template-gallery": templateGallery,
  "theme-switch": themeSwitch,
  "canvas-fit": canvasFit,
  "motion-curve": motionCurve,
};

/**
 * Draws each demo marker in the package guide.
 *
 * @throws {Error} When a marker's name is unknown or used twice on a page; the message has both.
 */
export const demoMarkers: HastPluginEntry = ({ fileURL }) => {
  const page = fileURL?.pathname.split("/").at(-1) ?? "";
  const drawn = new Set<string>();
  return defineHastPlugin({
    name: "demo-markers",
    raw(node, context) {
      const name = demoMarker(node.value);
      if (name === null) return;
      const draw = MARKERS[name];
      if (!draw)
        throw new Error(
          `${page}: unknown marker ${node.value}; the site draws ${Object.keys(MARKERS).join(", ")}`,
        );
      if (drawn.has(name)) throw new Error(`${page}: ${node.value} is on the page twice`);
      drawn.add(name);
      context.replaceNode(node, draw(page) as never);
    },
  });
};
