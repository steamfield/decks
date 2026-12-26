/**
 * Wires a choice figure's radios (src/lib/demo-figure.ts renders it): shows the picked option's
 * code, points the figure's link at its slide, and tells the caller which option to play.
 */

/** Shows one option's code and points the figure's link at its slide. */
function showOption(figure: HTMLElement, index: number) {
  const options = [...figure.querySelectorAll<HTMLElement>("[data-demo-option]")];
  const picked = options[index];
  if (!picked) throw new Error(`Demo option ${index} is missing: the figure has ${options.length}`);
  for (const option of options) option.toggleAttribute("data-selected", option === picked);
  const link = figure.querySelector("figcaption a");
  link?.setAttribute("href", picked.dataset.demoHref ?? "");
}

/**
 * Follows the figure's radios until the returned function is called.
 *
 * @param pick - Called with the picked option's index, in source order.
 */
export function wireDemoOptions(figure: HTMLElement, pick: (index: number) => void): () => void {
  const radios = [...figure.querySelectorAll<HTMLInputElement>("input[type=radio]")];
  const checked = () => radios.findIndex((radio) => radio.checked);
  const follow = () => {
    const index = checked();
    showOption(figure, index);
    pick(index);
  };
  for (const radio of radios) radio.addEventListener("change", follow);
  // The browser restores a form's state on a reload or Back without firing a change event.
  if (checked() > 0) follow();
  return () => {
    for (const radio of radios) radio.removeEventListener("change", follow);
  };
}
