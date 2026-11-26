import { DATA_TEMPLATE_NAMES } from "@react-decks/core";
import type { ReactNode } from "react";
import { ColumnGrowth } from "./column-growth";
import type { DataTemplateProps } from "./data-template-props";
import { LineTrend } from "./line-trend";
import { requireAccent, requireAffix, requireClick, requireText } from "./validate";
import { Waterfall } from "./waterfall";

/**
 * A ready-made chart that builds on clicks: pick a template, give it the numbers and a source,
 * and it takes colour, type and timing from the deck theme and motion tokens, then ends on the
 * one mark that makes the point. Each template is one readable file in this folder, shipped in
 * the package's docs/data-templates/ as a reference for custom charts.
 *
 * @throws {Error} When `template` is not a data template's name, or a prop violates its limits.
 */
export function DataTemplate(props: DataTemplateProps): ReactNode {
  const name: string = props.template;
  requireClick(name, props.at === undefined ? 0 : props.at);
  if (props.accent !== undefined) requireAccent(name, props.accent);
  if (props.title !== undefined) requireText(name, "title", props.title, 70);
  requireText(name, "source", props.source, 60);
  if (props.prefix !== undefined) requireAffix(name, "prefix", props.prefix);
  if (props.suffix !== undefined) requireAffix(name, "suffix", props.suffix);
  // Timelines are built once per mount; new data gets a fresh mount.
  const key = JSON.stringify(props);
  switch (props.template) {
    case "line-trend":
      return <LineTrend key={key} {...props} />;
    case "column-growth":
      return <ColumnGrowth key={key} {...props} />;
    case "waterfall":
      return <Waterfall key={key} {...props} />;
    default:
      // A slide that sets `clicks:` skips the click counter, so a wrong name can reach here.
      throw new Error(
        `DataTemplate template must be one of ${DATA_TEMPLATE_NAMES.join(", ")}, got ${JSON.stringify(name)}`,
      );
  }
}
