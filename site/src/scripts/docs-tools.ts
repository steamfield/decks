// Mounts the interactive tool each `[data-docs-tool]` names (src/lib/demo-markers.ts writes them)
// over its still picture once it is near the viewport. A tool whose code does not load leaves
// what the server sent, a picture or a sentence, which says the same thing.
import { type ComponentType, createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";

const LEAD = 600;

// biome-ignore lint/suspicious/noExplicitAny: the marker plugin writes each tool's props from that tool's own data type.
type Tool = ComponentType<any>;
/** Each tool's component, loaded only on a page that shows it. Its props come from `data-props`. */
export const TOOLS: Record<string, () => Promise<Tool>> = {
  "theme-switch": async () => (await import("../components/landing/ThemeSwitch")).ThemeSwitch,
  "canvas-fit": async () => (await import("../components/docs/CanvasFit")).CanvasFit,
  "motion-curve": async () => (await import("../components/docs/CurveTool")).CurveTool,
};

/**
 * Mounts every tool on the page as it comes near the viewport.
 *
 * @returns Unmounts them and stops watching.
 */
export function mountDocsTools(doc: Document = document, tools = TOOLS) {
  const roots: Root[] = [];
  let stopped = false;
  const mount = async (element: HTMLElement) => {
    const name = element.dataset.docsTool ?? "";
    const load = tools[name];
    if (!load) throw new Error(`No docs tool is named "${name}"`);
    const component = await load();
    if (stopped) return;
    const props = JSON.parse(element.dataset.props ?? "{}") as object;
    element.replaceChildren();
    const root = createRoot(element);
    roots.push(root);
    // In the same frame as the picture it replaces, so the page never shows a gap.
    flushSync(() => root.render(createElement(component, props)));
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        mount(target as HTMLElement).catch((error: unknown) => {
          console.error("A docs tool did not load; its picture stays.", error);
        });
      }
    },
    { rootMargin: `${LEAD}px 0px` },
  );
  for (const element of doc.querySelectorAll("[data-docs-tool]")) observer.observe(element);
  return () => {
    stopped = true;
    observer.disconnect();
    for (const root of roots) root.unmount();
  };
}
