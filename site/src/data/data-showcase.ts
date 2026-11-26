import { readFileSync } from "node:fs";
import { join } from "node:path";
import { deckSlides } from "./guide-demos";
import type { SlideSource } from "./motion-showcase";

export function dataTemplateNames(): string[] {
  const props = readFileSync(
    join(process.cwd(), "../packages/kit/src/data-templates/data-template-props.ts"),
    "utf8",
  );
  return Array.from(props.matchAll(/readonly template: "([\w-]+)"/g), ([, name]) => name).filter(
    (name): name is string => name !== undefined,
  );
}

export function loadDataShowcase(example: string): SlideSource[] {
  return deckSlides(example).map(({ file, source }) => {
    const code = source.replace(/\r?\n$/, "");
    return { file, source: code, lines: code.split("\n").length, components: [] };
  });
}
