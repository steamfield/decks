/**
 * Adds the chart's affixes to a localized magnitude. A signed value puts the sign
 * before its prefix. Callers supply the formatter so counters can keep the precision
 * of the final value throughout the tween.
 */
export function formatValue(
  value: number,
  format: Intl.NumberFormat,
  {
    prefix = "",
    suffix = "",
    signed = false,
  }: { prefix?: string; suffix?: string; signed?: boolean } = {},
): string {
  const sign = signed && value !== 0 ? (value < 0 ? "−" : "+") : "";
  return `${sign}${prefix}${format.format(Math.abs(value))}${suffix}`;
}
