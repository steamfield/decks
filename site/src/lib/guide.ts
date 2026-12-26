import { type MdastNode, markdownToMdast } from "satteri";
import type { DocData } from "../content/schema";

/** Preserve the quickstart URL; other guide pages use their filenames. */
export function guideId(file: string): string {
  const name = file.replace(/\.md$/, "");
  if (name === "README") return "overview";
  return name === "getting-started" ? "getting-started/quickstart" : name;
}

/** The pages under Getting started, in reading order. */
const gettingStarted: Record<string, number> = {
  overview: 0,
  "getting-started/quickstart": 1,
  agents: 2,
  "claude-desktop": 3,
};

/** The package guide has no frontmatter; the site derives its navigation metadata. */
export function guideData(id: string, body: string): DocData {
  const title = /^# (.+)$/m.exec(body)?.[1];
  if (!title) throw new Error(`Guide ${id} needs a level-one title.`);
  const paragraph =
    body
      .replace(/^# .+\r?\n/, "")
      .trim()
      .split(/\r?\n\s*\r?\n/)[0] ?? "";
  const summary = paragraph.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[`*]/g, "");
  return {
    title,
    description: summary.length > 160 ? `${summary.slice(0, 157).trimEnd()}...` : summary,
    group:
      id in gettingStarted
        ? "getting-started"
        : id === "cli" || id === "config"
          ? "reference"
          : "guides",
    order: gettingStarted[id] ?? 100,
  };
}

/** Guide-relative links need absolute site routes, including from the nested quickstart. */
export function guideLink(href: string): string {
  const match = /^(?:\.\/)?([\w-]+\.md)(#.*)?$/.exec(href);
  return match ? `/docs/${guideId(match[1] ?? "")}/${match[2] ?? ""}` : href;
}

/**
 * The name in a guide comment that stands for something the site draws, `<!-- demo: canvas-fit -->`,
 * or null for any other HTML. src/lib/demo-markers.ts draws it; plain Markdown shows nothing.
 */
export const demoMarker = (html: string) =>
  /^<!--\s*demo:\s*(.*?)\s*-->$/.exec(html.trim())?.[1] ?? null;

/** The names of the markers a page's Markdown holds, wherever they stand, in page order. */
export const markerNames = (markdown: string): string[] =>
  Array.from(markdown.matchAll(/<!--[\s\S]*?-->/g), ([comment]) => demoMarker(comment)).filter(
    (name) => name !== null,
  );

/** Rewrite parsed guide links in exports, and drop demo markers, while leaving code examples intact. */
export function guideMarkdown(source: string): string {
  const edits: { start: number; end: number; text: string }[] = [];
  const visit = (node: MdastNode) => {
    if (node.type === "link" || node.type === "definition") {
      const href = guideLink(node.url);
      const start = node.position?.start.offset;
      const end = node.position?.end.offset;
      if (href !== node.url && start !== undefined && end !== undefined) {
        const afterLabel =
          node.type === "link"
            ? (node.children.at(-1)?.position?.end.offset ?? start + 1)
            : source.indexOf("]:", start) + 2;
        const offset = source.indexOf(node.url, afterLabel);
        if (offset < afterLabel || offset + node.url.length > end)
          throw new Error(`Cannot locate guide link ${node.url}.`);
        edits.push({ start: offset, end: offset + node.url.length, text: href });
      }
    }
    if (node.type === "html" && demoMarker(node.value) !== null) {
      const start = node.position?.start.offset;
      const end = node.position?.end.offset;
      if (start === undefined || end === undefined)
        throw new Error(`Cannot locate ${node.value} in its page.`);
      // With the blank line after it, so the paragraphs around it stay one blank line apart.
      const gap = /^(?:[ \t]*\r?\n){0,2}/.exec(source.slice(end))?.[0].length ?? 0;
      edits.push({ start, end: end + gap, text: "" });
    }
    if ("children" in node) for (const child of node.children) visit(child);
  };
  visit(markdownToMdast(source));
  for (const edit of edits.sort((a, b) => b.start - a.start))
    source = source.slice(0, edit.start) + edit.text + source.slice(edit.end);
  return source;
}
