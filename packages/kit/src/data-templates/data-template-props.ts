/**
 * The props of every data template: what an author writes on `<DataTemplate>`. Limits are in
 * the comments because a slide has room for only so much. The dispatcher checks shared props.
 */
import type { TemplateBuild } from "@react-decks/core";
import type { Datum, TemplateBase } from "../motion-templates/motion-template-props";

/** Props every data template takes on top of `at` and `accent`. */
export interface DataBase extends TemplateBase {
  /**
   * The finding the chart supports, as a sentence of up to 70 characters, shown as the panel's
   * heading. Leave it out when the slide's own headline already says it.
   */
  readonly title?: string;
  /** The credit line under the chart, up to 60 characters. */
  readonly source: string;
}

/** Text printed around every value a template shows. */
export interface Affixes {
  /** Up to 8 characters. */
  readonly prefix?: string;
  /** Up to 8 characters. */
  readonly suffix?: string;
}

/** One named run of values, one per category. */
export interface Series {
  /** Up to 16 characters. */
  readonly label: string;
  readonly values: readonly number[];
}

/** Props the directable templates (line-trend, column-growth) share. */
export interface Directable {
  /**
   * How the chart paces its evidence and emphasis. `"steps"` (the default) is the template's
   * own build; `"focus"` shows every piece of evidence on the entrance click and the emphasis on
   * the next; `"together"` shows both on the entrance click.
   */
  readonly build?: TemplateBuild;
  /**
   * The heading the emphasis beat swaps in for `title`, up to 70 characters: the finding once
   * the comparison is on screen. With `build="together"` it is the heading from the start.
   */
  readonly takeaway?: string;
}

/** One observation on a line chart: a series and an x label, both by name. */
export interface LinePoint {
  readonly series: string;
  readonly x: string;
}

export type DataTemplateProps = DataBase &
  (
    | ({
        readonly template: "line-trend";
        /**
         * 2 to 24 category labels in order. At most eight are printed and they share the axis,
         * so the more that show the shorter each: 12 characters at 3, 5 at 7 or 8.
         */
        readonly x: readonly string[];
        /** 1 to 4 series, drawn one per click in this order; values at least 0, one per `x`. */
        readonly series: readonly Series[];
        /** The index of the series the last beat keeps forward; 0 by default. */
        readonly focus?: number;
        /** A note on the focus series: `x` is an index into `x`, `text` up to 40 characters. */
        readonly note?: { readonly x: number; readonly text: string };
        /**
         * Two observations the emphasis beat compares, by name: one series at two x labels
         * (the change between them) or two series at one x label (the gap). Replaces `focus`.
         */
        readonly compare?: { readonly from: LinePoint; readonly to: LinePoint };
      } & Affixes &
        Directable)
    | ({
        readonly template: "column-growth";
        /**
         * 2 to 8 periods in time order, the first value above 0. Labels share the axis, so the
         * more columns the shorter each: 12 characters at 3 columns, 5 at 8.
         */
        readonly columns: readonly Datum[];
        /**
         * The two columns the emphasis beat compares, by label, `from` before `to`; first and
         * last by default. `change` is `"relative"` (percent, the default), `"absolute"` (in the
         * chart's units) or `"points"` (percentage points; needs `suffix="%"`).
         */
        readonly compare?: {
          readonly from: string;
          readonly to: string;
          readonly change?: "relative" | "absolute" | "points";
        };
      } & Affixes &
        Directable)
    | ({
        readonly template: "waterfall";
        /**
         * The opening total, above 0. Its label shares the axis with the changes and the close,
         * so the more columns the shorter each: 10 characters at 4 columns, 5 at 8.
         */
        readonly start: Datum;
        /** 1 to 6 signed changes in order, none 0; labels as short as the opening's. */
        readonly changes: readonly Datum[];
        /** The closing column's label, as short as the opening's; its value is computed. */
        readonly end: string;
      } & Affixes)
    | ({
        readonly template: "stacked-bars";
        /** 2 to 6 group labels; the fewer the groups, the longer a label may be (6 characters at six, 12 at two). */
        readonly groups: readonly string[];
        /** 2 to 5 segments, stacked one per click from the bottom; one value of at least 0 per group. */
        readonly segments: readonly Series[];
        /** Draw every column 100 high and print whole percents of its total. */
        readonly normalize?: boolean;
        /** The index of the segment the last beat keeps forward; 0 by default. */
        readonly focus?: number;
      } & Affixes)
    | {
        readonly template: "data-table";
        /** 2 to 6 headings, up to 14 characters each. */
        readonly columns: readonly string[];
        /** 2 to 7 rows, one cell of up to 14 characters per column. */
        readonly rows: readonly (readonly string[])[];
        /**
         * The row, or with `column` the one cell, the last beat keeps forward. `column` runs from
         * 1: column 0 is the row's label.
         */
        readonly highlight: { readonly row: number; readonly column?: number };
      }
    | ({
        readonly template: "slope";
        /** The left heading, up to 12 characters. */
        readonly from: string;
        /** The right heading, up to 12 characters. */
        readonly to: string;
        /** 2 to 7 rows; labels up to 14 characters, both values at least 0. */
        readonly rows: readonly {
          readonly label: string;
          readonly from: number;
          readonly to: number;
        }[];
        /** The index of the row the last beat keeps forward; 0 by default. */
        readonly focus?: number;
      } & Affixes)
    | ({
        readonly template: "funnel";
        /** 2 to 6 stages in order, values above 0 and never increasing; labels up to 16 characters. */
        readonly stages: readonly Datum[];
      } & Affixes)
    | {
        readonly template: "quadrant";
        /** The ends of the horizontal axis, up to 14 characters each. */
        readonly x: { readonly low: string; readonly high: string };
        /** The ends of the vertical axis, up to 14 characters each. */
        readonly y: { readonly low: string; readonly high: string };
        /** 2 to 8 items; labels up to 14 characters, `x` and `y` from 0 to 1. */
        readonly items: readonly {
          readonly label: string;
          readonly x: number;
          readonly y: number;
        }[];
        /** The index of the item that lands last; 0 by default. */
        readonly focus?: number;
        /** Four names, up to 16 characters: top left, top right, bottom left, bottom right. */
        readonly quadrants?: readonly string[];
      }
    | {
        readonly template: "scatter";
        /** The horizontal measure's name, up to 24 characters. */
        readonly x: string;
        /** The vertical measure's name, up to 24 characters. */
        readonly y: string;
        /** 3 to 40 points; at most 5 carry a `label` of up to 14 characters. */
        readonly points: readonly {
          readonly x: number;
          readonly y: number;
          readonly label?: string;
        }[];
        /** Draw the least-squares line on the last beat. Required when no point has a `label`. */
        readonly trend?: boolean;
      }
    | {
        readonly template: "gantt";
        /** 2 to 12 column labels, up to 6 characters each; time runs from 0 to their count. */
        readonly ticks: readonly string[];
        /** 2 to 7 tasks; labels up to 18 characters, `0 <= start < end <= ticks.length`. */
        readonly tasks: readonly {
          readonly label: string;
          readonly start: number;
          readonly end: number;
        }[];
        /** Where today falls, in tick units. */
        readonly today?: number;
        /** The index of the task the last beat keeps forward; 0 by default. */
        readonly focus?: number;
      }
    | ({
        readonly template: "heat-grid";
        /** 2 to 8 headings, up to 6 characters each. */
        readonly columns: readonly string[];
        /** 2 to 7 rows; labels up to 12 characters, one value of at least 0 per column. */
        readonly rows: readonly Series[];
        /** The cell the last beat keeps forward. */
        readonly focus: { readonly row: number; readonly column: number };
      } & Affixes)
    | ({
        readonly template: "progress-goal";
        /** What is being counted, up to 24 characters. */
        readonly label: string;
        /** At least 0. */
        readonly value: number;
        /** Above 0. */
        readonly goal: number;
      } & Affixes)
    | ({
        readonly template: "market-size";
        /** 2 or 3 markets, largest first, each smaller than the one before; labels up to 20 characters. */
        readonly markets: readonly Datum[];
      } & Affixes)
    | ({
        readonly template: "mekko";
        /** 2 to 4 segment names, up to 14 characters each. */
        readonly segments: readonly string[];
        /** 2 to 5 columns; labels up to 10 characters, one value of at least 0 per segment. */
        readonly columns: readonly Series[];
        /** The cell the last beat keeps forward. */
        readonly focus: { readonly column: number; readonly segment: number };
      } & Affixes)
  );

export type DataTemplateName = DataTemplateProps["template"];

/** The props one data template receives. */
export type DataProps<Name extends DataTemplateName> = Extract<
  DataTemplateProps,
  { template: Name }
>;
