import { DATA_TEMPLATE_NAMES } from "@react-decks/core";
import type { ReactNode } from "react";
import { ColumnGrowth } from "./column-growth";
import type { DataTemplateProps } from "./data-template-props";
import { LineTrend } from "./line-trend";
import { requireAccent, requireText } from "./validate";
import { Waterfall } from "./waterfall";

/**
 * A ready-made chart that builds on clicks: pick a template, give it the numbers and a source,
 * and it takes colour, type and timing from the deck theme and motion tokens, then ends on the
 * one mark that makes the point. Each template is one readable file in this folder, shipped in
 * the package's docs/data-templates/ as a reference for custom charts.
 *
 * @throws {Error} When `template` is not a data template's name `accent` is not a theme hue, or `title` is
 *   blank or too long.
 */
export function DataTemplate(props: DataTemplateProps): ReactNode {
  // Timelines are built once per mount; new data gets a fresh mount.
  const key = JSON.stringify(props);
  const name: string = props.template;
  if (props.accent !== undefined) requireAccent(name, props.accent);
  if (props.title !== undefined) requireText(name, "title", props.title, 70);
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
