/**
 * Wires a choice figure's radios (src/lib/demo-figure.ts renders it): shows the picked option's
 * code, points the figure's link at its slide, and tells the caller which option to play.
 */

/**
 * Follows the figure's radios until the returned function is called.
 *
 * @param pick - Called with the picked option's index, in source order.
 */
export function wireDemoOptions(_figure: HTMLElement, _pick: (index: number) => void): () => void {
  throw new Error("not implemented");
}
