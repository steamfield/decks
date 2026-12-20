/**
 * The build modes a directable template takes through its `build` prop, owned here so the MDX
 * click counter (`node`) and the templates (`kit`) agree on how many clicks each mode takes.
 * `steps` is each template's own beat rule; `focus` shows every piece of evidence on the
 * entrance beat and the emphasis on the next; `together` shows both on the entrance beat.
 */

/** Every value `build` accepts. */
export const TEMPLATE_BUILDS = ["steps", "focus", "together"] as const;

/** How a directable template paces its evidence and emphasis. */
export type TemplateBuild = (typeof TEMPLATE_BUILDS)[number];

/** The templates, data and motion, that take a `build` prop. */
export const BUILD_TEMPLATES = ["bar-board", "column-growth", "line-trend"] as const;

/**
 * The beats a build takes from the template's entrance click, or undefined for `steps`, which
 * keeps the template's own rule.
 */
export function buildBeats(build: TemplateBuild): number | undefined {
  if (build === "focus") return 2;
  if (build === "together") return 1;
  return undefined;
}
