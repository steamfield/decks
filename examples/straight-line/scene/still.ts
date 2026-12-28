import { turn } from "../data/wheel";
import { drawing, startAngle, type View } from "./drawing";

/** The picture `wheel` starts from, as an SVG. `distance` is from the hub to the pin. */
export function still(view: View, distance: number) {
  const paths = drawing(view, startAngle, distance).map(
    ({ d, fill, stroke, width, transform: [x, y, a] }) =>
      `<path transform="translate(${x} ${y}) rotate(${(a * 360) / turn})" d="${d}" fill="${fill || "none"}" stroke="${stroke || "none"}" stroke-width="${width}"/>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-510 -510 1020 1020">${paths.join("")}</svg>`;
}
