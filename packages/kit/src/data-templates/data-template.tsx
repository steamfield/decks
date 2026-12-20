import { BUILD_TEMPLATES, DATA_TEMPLATE_NAMES } from "@react-decks/core";
import type { ReactNode } from "react";
import { ColumnGrowth } from "./column-growth";
import { DataTable } from "./data-table";
import type { DataTemplateProps } from "./data-template-props";
import { Funnel } from "./funnel";
import { Gantt } from "./gantt";
import { HeatGrid } from "./heat-grid";
import { LineTrend } from "./line-trend";
import { MarketSize } from "./market-size";
import { Mekko } from "./mekko";
import { ProgressGoal } from "./progress-goal";
import { Quadrant } from "./quadrant";
import { Scatter } from "./scatter";
import { Slope } from "./slope";
import { StackedBars } from "./stacked-bars";
import {
  invalid,
  requireAccent,
  requireAffix,
  requireBuild,
  requireClick,
  requireText,
} from "./validate";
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
  if ("prefix" in props && props.prefix !== undefined) requireAffix(name, "prefix", props.prefix);
  if ("suffix" in props && props.suffix !== undefined) requireAffix(name, "suffix", props.suffix);
  const directable = BUILD_TEMPLATES.some((template) => template === name);
  for (const prop of ["build", "takeaway"] as const) {
    const value: unknown = prop in props ? Reflect.get(props, prop) : undefined;
    if (value === undefined) continue;
    // MDX is not type checked, so a directable prop can reach a template that would ignore it.
    if (!directable)
      invalid(name, prop, "be left out: only line-trend and column-growth take it", value);
    if (prop === "build") requireBuild(name, value);
    else requireText(name, prop, value, 70);
  }
  // Timelines are built once per mount; new data gets a fresh mount.
  const key = JSON.stringify(props);
  switch (props.template) {
    case "line-trend":
      return <LineTrend key={key} {...props} />;
    case "column-growth":
      return <ColumnGrowth key={key} {...props} />;
    case "waterfall":
      return <Waterfall key={key} {...props} />;
    case "stacked-bars":
      return <StackedBars key={key} {...props} />;
    case "data-table":
      return <DataTable key={key} {...props} />;
    case "slope":
      return <Slope key={key} {...props} />;
    case "funnel":
      return <Funnel key={key} {...props} />;
    case "quadrant":
      return <Quadrant key={key} {...props} />;
    case "scatter":
      return <Scatter key={key} {...props} />;
    case "gantt":
      return <Gantt key={key} {...props} />;
    case "heat-grid":
      return <HeatGrid key={key} {...props} />;
    case "progress-goal":
      return <ProgressGoal key={key} {...props} />;
    case "market-size":
      return <MarketSize key={key} {...props} />;
    case "mekko":
      return <Mekko key={key} {...props} />;
    default:
      // A slide that sets `clicks:` skips the click counter, so a wrong name can reach here.
      throw new Error(
        `DataTemplate template must be one of ${DATA_TEMPLATE_NAMES.join(", ")}, got ${JSON.stringify(name)}`,
      );
  }
}
