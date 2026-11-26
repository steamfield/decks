/**
 * The props of every data template: what an author writes on `<DataTemplate>`. Limits are in
 * the comments because a slide has room for only so much. The dispatcher checks shared props.
 */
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

export type DataTemplateProps = DataBase &
  (
    | ({
        readonly template: "line-trend";
        /** 2 to 24 category labels in order, up to 6 characters each. */
        readonly x: readonly string[];
        /** 1 to 4 series, drawn one per click in this order; values at least 0, one per `x`. */
        readonly series: readonly Series[];
        /** The index of the series the last beat keeps forward; 0 by default. */
        readonly focus?: number;
        /** A note on the focus series: `x` is an index into `x`, `text` up to 40 characters. */
        readonly note?: { readonly x: number; readonly text: string };
      } & Affixes)
    | ({
        readonly template: "column-growth";
        /**
         * 2 to 8 periods in time order, the first value above 0. Labels share the axis, so the
         * more columns the shorter each: 12 characters at 3 columns, 5 at 8.
         */
        readonly columns: readonly Datum[];
      } & Affixes)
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
  );

export type DataTemplateName = DataTemplateProps["template"];

/** The props one data template receives. */
export type DataProps<Name extends DataTemplateName> = Extract<
  DataTemplateProps,
  { template: Name }
>;
