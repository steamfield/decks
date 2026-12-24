import {
  BUILD_TEMPLATES,
  buildBeats,
  DATA_TEMPLATE_BEATS,
  DATA_TEMPLATE_NAMES,
  MOTION_TEMPLATE_BEATS,
  MOTION_TEMPLATE_NAMES,
  TEMPLATE_BUILDS,
  type TemplateBuild,
} from "@react-decks/core";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { type PluggableList, unified } from "unified";
import { DeckError } from "../dev/errors";
import { PUBLIC_SPECIFIERS } from "../dev/specifiers";
import { parseCodeOptions } from "./code-options";
import { isMagicMove, parseMagicMove } from "./magic-move";
import { parseMermaidFence } from "./mermaid-fence";

export const stepNames = new Set([
  "Step",
  "Steps",
  "Stagger",
  "TextReveal",
  "Highlight",
  "CountUp",
  "Draw",
  "Mark",
  "Camera",
  "RouteMarker",
  "ShapeMorph",
  "ChartSteps",
  "MotionTemplate",
  "DataTemplate",
  "Video",
]);

const parser = unified().use(remarkParse).use(remarkMdx);
/** A slide's MDX syntax tree, as remark-mdx parses it. */
export type SlideTree = ReturnType<typeof parser.parse>;
type SlideTreeNode = SlideTree["children"][number];
type Element = Extract<
  ReturnType<typeof parser.parse>["children"][number],
  { type: "mdxJsxFlowElement" }
>;

/** The slice of a slide's syntax tree that counting clicks and classifying a slide read. */
export interface ClickNode {
  type: string;
  name?: unknown;
  depth?: number;
  value?: unknown;
  meta?: string | null;
  lang?: string | null;
  attributes?: Element["attributes"];
  data?: unknown;
  children?: ClickNode[];
  position?: { start: { line: number; column: number; offset?: number }; end: { offset?: number } };
}

/**
 * A node's children as MDX renders them: a paragraph holding only JSX elements stands for those
 * elements, and blank text is dropped.
 */
export function elementChildren(node: ClickNode | undefined): ClickNode[] {
  return (node?.children ?? [])
    .flatMap((child) =>
      child.type === "paragraph" &&
      child.children?.every(
        (part) =>
          part.type === "mdxJsxTextElement" ||
          (part.type === "text" &&
            typeof part.value === "string" &&
            /^[\t\n\v\f\r ]*$/.test(part.value)),
      )
        ? child.children
        : [child],
    )
    .filter(
      (child) => child.type !== "text" || typeof child.value !== "string" || child.value.trim(),
    );
}

function integerAttribute(node: ClickNode, name: string, file: string): number {
  const attribute = node.attributes?.find(
    (attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === name,
  );
  const value = attribute?.type === "mdxJsxAttribute" ? attribute.value : undefined;
  const statement =
    typeof value === "object" && value !== null ? value.data?.estree?.body[0] : undefined;
  const expression = statement?.type === "ExpressionStatement" ? statement.expression : undefined;
  if (
    expression?.type === "Literal" &&
    typeof expression.value === "number" &&
    Number.isInteger(expression.value) &&
    expression.value >= 0
  )
    return expression.value;
  throw new DeckError(
    `<${node.name} ${name}={${typeof value === "object" && value !== null ? value.value : String(value)}}>: ${name} must be a literal whole number (${name}={2}). To compute it, set clicks: in the frontmatter.`,
    file,
    node.position?.start,
  );
}

/**
 * The length of the array literal passed as `prop`, or undefined when it is anything else (an
 * identifier, a spread, absent). MDX applies JSX props in source order, so a repeated prop counts
 * its last occurrence.
 */
function literalArrayLength(node: ClickNode, prop: string): number | undefined {
  const attribute = node.attributes?.findLast(
    (attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === prop,
  );
  const value = attribute?.type === "mdxJsxAttribute" ? attribute.value : undefined;
  const statement =
    typeof value === "object" && value !== null ? value.data?.estree?.body[0] : undefined;
  const array = statement?.type === "ExpressionStatement" ? statement.expression : undefined;
  if (
    array?.type !== "ArrayExpression" ||
    array.elements.some((item) => item?.type === "SpreadElement")
  )
    return undefined;
  return array.elements.length;
}

/**
 * The length of the array literal passed as `prop`, or a `DeckError` built by `problem` from the
 * prop's source text when it is anything else (an identifier, a spread).
 */
function arrayLiteralLength(
  node: ClickNode,
  prop: string,
  file: string,
  problem: (source: string) => string,
): number {
  const length = literalArrayLength(node, prop);
  if (length !== undefined) return length;
  const attribute = node.attributes?.findLast(
    (attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === prop,
  );
  const value = attribute?.type === "mdxJsxAttribute" ? attribute.value : undefined;
  throw new DeckError(
    problem(typeof value === "object" && value !== null ? value.value : String(value)),
    file,
    node.position?.start,
  );
}

/** An attribute as written. MDX applies JSX props in source order, so the last occurrence wins. */
function attributeValue(node: Pick<ClickNode, "attributes">, name: string) {
  const attribute = node.attributes?.findLast(
    (attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === name,
  );
  return attribute?.type === "mdxJsxAttribute" ? attribute.value : undefined;
}

/** A string attribute, or the literal inside `{...}`; anything else comes back as written. */
export function literalAttribute(node: Pick<ClickNode, "attributes">, name: string): unknown {
  const value = attributeValue(node, name);
  const statement = value && typeof value === "object" ? value.data?.estree?.body[0] : undefined;
  const expression = statement?.type === "ExpressionStatement" ? statement.expression : undefined;
  return expression?.type === "Literal" ? expression.value : value;
}

function templateAttributes(node: ClickNode, file: string) {
  // MDX applies JSX props in source order, so the last occurrence wins.
  const attributes = node.attributes?.toReversed();
  const name = literalAttribute(node, "template");
  if (typeof name !== "string")
    throw new DeckError(
      `<${node.name}> template must be a literal string. To compute it, set clicks: in the frontmatter.`,
      file,
      node.position?.start,
    );
  const at =
    attributeValue(node, "at") === undefined
      ? 0
      : integerAttribute(
          { ...node, attributes, name: `${node.name} template=${JSON.stringify(name)}` },
          "at",
          file,
        );
  // Checked once the template's family is known, so a misspelt name reads as unknown.
  const build =
    attributeValue(node, "build") === undefined
      ? undefined
      : { value: literalAttribute(node, "build") };
  return { name, at, build };
}

/**
 * Checks a template's `build` attribute names a build mode, on a template that has them.
 *
 * @param value - The attribute's literal value, or its expression when it is not a literal.
 * @throws {DeckError} When `build` is not a literal string, not a build mode, or set on a
 *   template without build modes.
 */
function templateBuild(node: ClickNode, file: string, name: string, value: unknown): TemplateBuild {
  const label = `<${node.name} template=${JSON.stringify(name)}>`;
  if (!BUILD_TEMPLATES.some((template) => template === name))
    throw new DeckError(
      `${label} build: only ${BUILD_TEMPLATES.join(", ")} take a build.`,
      file,
      node.position?.start,
    );
  const build = TEMPLATE_BUILDS.find((mode) => mode === value);
  if (build) return build;
  throw new DeckError(
    typeof value === "string"
      ? `${label} build must be one of ${TEMPLATE_BUILDS.join(", ")}, got ${JSON.stringify(value)}.`
      : `${label} build must be a literal string. To compute it, set clicks: in the frontmatter.`,
    file,
    node.position?.start,
  );
}

function unknownTemplate(
  node: ClickNode,
  file: string,
  name: string,
  validNames: readonly string[],
): DeckError {
  return new DeckError(
    `<${node.name} template=${JSON.stringify(name)}>: unknown template. Valid templates: ${validNames.join(", ")}.`,
    file,
    node.position?.start,
  );
}

/**
 * A template's beats, or the list prop they depend on when that prop is not an array literal (an
 * imported series), so the caller decides whether an uncountable template is an error.
 */
type TemplateBeats = number | { readonly listProp: string };

function templateListError(node: ClickNode, file: string, prop: string): DeckError {
  return new DeckError(
    `<${node.name}> ${prop} must be an array literal of known length. To compute it, set clicks: in the frontmatter.`,
    file,
    node.position?.start,
  );
}

/** A `build` attribute as written, before it is checked against the template. */
type BuildAttribute = { readonly value: unknown } | undefined;

/**
 * The beats a fixed-count build takes, checked against the template, or undefined when the
 * template's own rule applies (no build, or `steps`). A fixed count never reads the list prop,
 * so a `focus` or `together` build counts even when its data is imported.
 */
function fixedBuildBeats(
  node: ClickNode,
  file: string,
  name: string,
  build: BuildAttribute,
): number | undefined {
  return build && buildBeats(templateBuild(node, file, name, build.value));
}

function motionTemplateBeats(
  node: ClickNode,
  file: string,
  name: string,
  build: BuildAttribute,
): TemplateBeats {
  const known = MOTION_TEMPLATE_NAMES.find((candidate) => candidate === name);
  if (!known) throw unknownTemplate(node, file, name, MOTION_TEMPLATE_NAMES);
  const fixed = fixedBuildBeats(node, file, known, build);
  if (fixed !== undefined) return fixed;
  const rule = MOTION_TEMPLATE_BEATS[known];
  if (rule.kind === "one") return 1;
  if (rule.kind === "two") return 2;
  return literalArrayLength(node, rule.prop) ?? { listProp: rule.prop };
}

function dataTemplateBeats(
  node: ClickNode,
  file: string,
  name: string,
  build: BuildAttribute,
): TemplateBeats {
  const known = DATA_TEMPLATE_NAMES.find((candidate) => candidate === name);
  if (!known) throw unknownTemplate(node, file, name, DATA_TEMPLATE_NAMES);
  const fixed = fixedBuildBeats(node, file, known, build);
  if (fixed !== undefined) return fixed;
  const rule = DATA_TEMPLATE_BEATS[known];
  if (rule.kind === "fixed") return rule.beats;
  const length = literalArrayLength(node, rule.prop);
  return length === undefined ? { listProp: rule.prop } : length + rule.extra;
}

function rejectExpressionSteps(
  node: unknown,
  file: string,
  names: ReadonlyMap<string, string>,
): void {
  if (typeof node !== "object" || node === null) return;
  if (
    "type" in node &&
    node.type === "JSXOpeningElement" &&
    "name" in node &&
    typeof node.name === "object" &&
    node.name !== null &&
    "name" in node.name &&
    typeof node.name.name === "string" &&
    names.has(node.name.name)
  ) {
    const start =
      "loc" in node && typeof node.loc === "object" && node.loc !== null && "start" in node.loc
        ? node.loc.start
        : undefined;
    const loc =
      typeof start === "object" &&
      start !== null &&
      "line" in start &&
      typeof start.line === "number" &&
      "column" in start &&
      typeof start.column === "number"
        ? { line: start.line, column: start.column + 1 }
        : undefined;
    throw new DeckError(
      `<${node.name.name}> inside a JavaScript expression cannot be counted. To compute it, set clicks: in the frontmatter.`,
      file,
      loc,
    );
  }
  for (const child of Object.values(node)) rejectExpressionSteps(child, file, names);
}

/** Whether importing `imported` from the module `source` brings in one of the framework's steps. */
function isStepImport(imported: string, source: string): boolean {
  if (!stepNames.has(imported)) return false;
  if (source === "@react-decks/motion" || source === PUBLIC_SPECIFIERS.motion) return true;
  if (imported === "Video")
    return source === "@react-decks/runtime" || source === PUBLIC_SPECIFIERS.runtime;
  return (
    ["ChartSteps", "MotionTemplate", "DataTemplate"].includes(imported) &&
    source === "@steamfield/decks/kit"
  );
}

/**
 * The step components a slide's JSX names resolve to: the deck-wide `motionNames`, minus names
 * the slide rebinds (a local import, function, class or variable), plus names it imports from
 * the framework under another name. Keys are JSX names; values are the built-in they mean.
 */
export function slideStepNames(
  tree: { children: readonly SlideTreeNode[] },
  motionNames: ReadonlyMap<string, string>,
): Map<string, string> {
  return slideBuiltIns(tree, motionNames, isStepImport);
}

/**
 * The built-ins a slide's JSX names resolve to, as `slideStepNames` resolves the steps.
 *
 * @param deckNames - What each JSX name means before the slide's own imports and bindings.
 * @param isBuiltInImport - Whether importing `imported` from `source` brings in a built-in.
 */
export function slideBuiltIns(
  tree: { children: readonly SlideTreeNode[] },
  deckNames: ReadonlyMap<string, string>,
  isBuiltInImport: (imported: string, source: string) => boolean,
): Map<string, string> {
  const names = new Map(deckNames);
  for (const node of tree.children) {
    if (node.type !== "mdxjsEsm") continue;
    for (const statement of node.data?.estree?.body ?? []) {
      if (statement.type === "ImportDeclaration") {
        for (const specifier of statement.specifiers) {
          const local = specifier.local.name;
          names.delete(local);
          if (specifier.type !== "ImportSpecifier") continue;
          const imported =
            specifier.imported.type === "Identifier"
              ? specifier.imported.name
              : specifier.imported.value;
          const source = statement.source.value;
          if (
            typeof imported === "string" &&
            typeof source === "string" &&
            isBuiltInImport(imported, source)
          )
            names.set(local, imported);
        }
        continue;
      }
      const declaration =
        statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration"
          ? statement.declaration
          : statement;
      if (declaration?.type === "FunctionDeclaration" || declaration?.type === "ClassDeclaration") {
        if (declaration.id) names.delete(declaration.id.name);
      } else if (declaration?.type === "VariableDeclaration") {
        const bindings = declaration.declarations.map(({ id }) => id);
        for (const binding of bindings) {
          if (binding.type === "Identifier") names.delete(binding.name);
          else if (binding.type === "ObjectPattern")
            for (const property of binding.properties)
              bindings.push(property.type === "RestElement" ? property.argument : property.value);
          else if (binding.type === "ArrayPattern")
            for (const element of binding.elements) {
              if (element) bindings.push(element);
            }
          else if (binding.type === "RestElement") bindings.push(binding.argument);
          else if (binding.type === "AssignmentPattern") bindings.push(binding.left);
        }
      }
    }
  }
  // Intrinsic tags and member expressions do not resolve through this component map.
  for (const name of names.keys()) {
    if (/^[a-z]|[.-]/.test(name)) names.delete(name);
  }
  return names;
}

/** A template whose beats depend on a list prop that is not an array literal. */
export interface UncountedTemplate {
  readonly template: string;
  readonly prop: string;
  readonly line: number;
}

/** How far a slide's step components reach, for checking a declared `clicks:` against it. */
export interface SlideReach {
  /** The last click any counted element reveals on. */
  readonly clicks: number;
  /** What reveals on that click: a template name, `<Step>`, `code block`; undefined at 0. */
  readonly reachedBy: string | undefined;
  /** The line `reachedBy` starts on in `source`; undefined at 0. */
  readonly reachedLine: number | undefined;
  /** Templates left out of `clicks` because their list prop is not an array literal. */
  readonly uncounted: readonly UncountedTemplate[];
}

const defaultMotionNames = new Map(Array.from(stepNames, (name) => [name, name]));

/**
 * Parses a slide's MDX, or returns undefined when it has a syntax error, which the slide compiler
 * reports.
 *
 * @param remarkPlugins - The deck's slide remark plugins, so its syntax (math) parses as compiled.
 * @throws When a plugin fails for any reason but the slide's syntax.
 */
export function parseSlide(
  source: string,
  remarkPlugins: PluggableList = [],
): SlideTree | undefined {
  try {
    return parser().use(remarkPlugins).parse(source);
  } catch (cause) {
    if (
      cause instanceof Error &&
      "source" in cause &&
      typeof cause.source === "string" &&
      "ruleId" in cause &&
      typeof cause.ruleId === "string"
    )
      return undefined;
    throw cause;
  }
}

/** Syntax errors belong to the slide compiler; mid-edit they retain the last total. */
export function countClicks(
  source: string,
  file: string,
  previous = 0,
  motionNames: ReadonlyMap<string, string> = defaultMotionNames,
  remarkPlugins: PluggableList = [],
): number {
  return walkClicks(source, file, previous, motionNames, remarkPlugins, undefined).clicks;
}

/**
 * The same count as `countClicks`, except that a template whose list prop is not an array
 * literal is listed in `uncounted` instead of throwing. A slide that declares `clicks:` may
 * import its data, and `decks check` never runs those imports. A syntax error counts as 0.
 *
 * @throws {DeckError} For every other construct `countClicks` cannot count.
 */
export function reachClicks(
  source: string,
  file: string,
  motionNames: ReadonlyMap<string, string> = defaultMotionNames,
  remarkPlugins: PluggableList = [],
): SlideReach {
  const uncounted: UncountedTemplate[] = [];
  return { ...walkClicks(source, file, 0, motionNames, remarkPlugins, uncounted), uncounted };
}

/**
 * Walks a slide for its last click. With `uncounted`, an uncountable template list is recorded
 * there; without it, it throws.
 */
function walkClicks(
  source: string,
  file: string,
  previous: number,
  motionNames: ReadonlyMap<string, string>,
  remarkPlugins: PluggableList,
  uncounted: UncountedTemplate[] | undefined,
): { clicks: number; reachedBy: string | undefined; reachedLine: number | undefined } {
  const tree = parseSlide(source, remarkPlugins);
  if (!tree) return { clicks: previous, reachedBy: undefined, reachedLine: undefined };
  const names = slideStepNames(tree, motionNames);
  let total = 0;
  let reachedBy: string | undefined;
  let reachedLine: number | undefined;
  const walk = (node: ClickNode): void => {
    const reach = (click: number, by: string) => {
      if (click <= total) return;
      total = click;
      reachedBy = by;
      reachedLine = node.position?.start.line ?? 1;
    };
    if (
      (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
      node.name === "Notes"
    )
      return;
    if (node.type === "code" && typeof node.value === "string") {
      // A mermaid fence's info string is the diagram's `at=<n>`, not code-block options.
      if (node.lang === "mermaid") {
        const { steps, at } = parseMermaidFence(
          node.value,
          node.meta ?? "",
          file,
          node.position?.start,
        );
        if (steps.length > 1) reach(at + steps.length - 2, "mermaid diagram");
        return;
      }
      if (isMagicMove(node.lang, node.meta)) {
        const move = parseMagicMove(
          node.value,
          node.meta ?? "",
          file,
          node.position?.start.line ?? 1,
        );
        reach(
          move.at + move.steps.reduce((sum, step) => sum + Math.max(1, step.ranges.length), 0) - 1,
          "code block",
        );
        return;
      }
      const { steps, at } = parseCodeOptions(node.meta ?? "", node.value.split("\n").length, file);
      if (steps) reach(at + steps.length - 1, "code block");
    }
    rejectExpressionSteps(node.data, file, names);
    rejectExpressionSteps(node.attributes, file, names);
    const element = node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";
    const motion = typeof node.name === "string" ? names.get(node.name) : undefined;
    if (element && motion) {
      if (node.attributes?.some((attribute) => attribute.type === "mdxJsxExpressionAttribute"))
        throw new DeckError(
          `<${node.name}> spread attributes cannot be counted. To compute it, set clicks: in the frontmatter.`,
          file,
          node.position?.start,
        );
      if (motion === "Steps") {
        const from = integerAttribute(node, "from", file);
        let children = 0;
        const content = elementChildren(node);
        if (content.length === 1 && content[0]?.type === "list") {
          children = content[0].children?.length ?? 0;
        } else if (content.length === 1 && ["ul", "ol"].includes(String(content[0]?.name))) {
          children = elementChildren(content[0]).filter(
            (child) =>
              (child.type === "mdxJsxFlowElement" || child.type === "mdxJsxTextElement") &&
              child.name === "li",
          ).length;
        } else
          for (const child of content) {
            if (child.type === "mdxJsxFlowElement" || child.type === "mdxJsxTextElement")
              children++;
            else
              throw new DeckError(
                `<Steps> children must be JSX elements or a single markdown list. To compute it, set clicks: in the frontmatter.`,
                file,
                node.position?.start,
              );
          }
        if (children) reach(from + children - 1, `<${node.name}>`);
      } else if (motion === "MotionTemplate" || motion === "DataTemplate") {
        const { name, at, build } = templateAttributes(node, file);
        const beats =
          motion === "MotionTemplate"
            ? motionTemplateBeats(node, file, name, build)
            : dataTemplateBeats(node, file, name, build);
        if (typeof beats === "number") reach(at + beats - 1, name);
        else if (uncounted)
          uncounted.push({
            template: name,
            prop: beats.listProp,
            line: node.position?.start.line ?? 1,
          });
        else throw templateListError(node, file, beats.listProp);
      } else if (motion === "ChartSteps") {
        // MDX applies JSX props in source order, so the last occurrence wins.
        const at = integerAttribute(
          { ...node, attributes: node.attributes?.toReversed() },
          "at",
          file,
        );
        const specs = arrayLiteralLength(
          node,
          "specs",
          file,
          (source) =>
            `<${node.name} specs={${source}}>: specs must be a literal array. To compute it, set clicks: in the frontmatter.`,
        );
        reach(at + specs - 2, `<${node.name}>`);
      } else if (motion === "Camera" || motion === "RouteMarker" || motion === "ShapeMorph") {
        // MDX applies JSX props in source order, so the last occurrence wins.
        const attributes = node.attributes?.toReversed();
        const at = integerAttribute({ ...node, attributes }, "at", file);
        const prop = motion === "ShapeMorph" ? "paths" : "stops";
        const length = arrayLiteralLength(
          node,
          prop,
          file,
          () =>
            `<${node.name}> ${prop} must be an array literal of known length. To compute it, set clicks: in the frontmatter.`,
        );
        reach(at + length - 2, `<${node.name}>`);
      } else if (motion === "Video") {
        // A video without `at` plays when the slide opens, so it adds no click.
        const hasAt = node.attributes?.some(
          (attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === "at",
        );
        if (hasAt) reach(integerAttribute(node, "at", file), `<${node.name}>`);
      } else {
        const at = integerAttribute(node, "at", file);
        const hasUntil = node.attributes?.some(
          (attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === "until",
        );
        const until =
          hasUntil && ["Step", "Stagger", "Highlight", "Draw", "Mark"].includes(motion)
            ? integerAttribute(node, "until", file)
            : undefined;
        if (until !== undefined && until <= at)
          throw new DeckError(
            `<${node.name}> until must be greater than at. To compute it, set clicks: in the frontmatter.`,
            file,
            node.position?.start,
          );
        reach(until ?? at, `<${node.name}>`);
      }
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(tree);
  return { clicks: total, reachedBy, reachedLine };
}
