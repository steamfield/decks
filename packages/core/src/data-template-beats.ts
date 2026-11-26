/**
 * How many clicks each kit data template takes, owned here so the MDX click counter (`node`)
 * and the templates (`kit`) read one table. A template's first beat plays on its `at` click and
 * each further beat on the click after; the kit's data-template beats test renders every
 * template against this table so the two cannot drift.
 */

/** Every `<DataTemplate template="...">` name, in alphabetical order. */
export const DATA_TEMPLATE_NAMES = ["column-growth", "line-trend", "waterfall"] as const;

/** A data template name the click counter knows. */
export type DataTemplateBeatName = (typeof DATA_TEMPLATE_NAMES)[number];

/**
 * A fixed number of beats, or one beat per entry of the named list prop plus `extra` beats
 * after the list (the focus beat).
 */
export type DataTemplateBeatRule =
  | { readonly kind: "fixed"; readonly beats: number }
  | { readonly kind: "list"; readonly prop: "series"; readonly extra: number };

/** Each data template's beat rule. */
export const DATA_TEMPLATE_BEATS: Readonly<Record<DataTemplateBeatName, DataTemplateBeatRule>> = {
  "column-growth": { kind: "fixed", beats: 2 },
  "line-trend": { kind: "list", prop: "series", extra: 1 },
  waterfall: { kind: "fixed", beats: 3 },
};
