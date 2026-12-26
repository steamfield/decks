/** The still for each state, rendered by scripts/plates.mjs. */
const plates = import.meta.glob<string>("../plates/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});

/** The URL of a state's still, or undefined when none has been rendered. */
export function plateUrl(slide: string, click: number): string | undefined {
  return plates[`../plates/${slide}-${click}.webp`];
}
