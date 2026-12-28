/** The words painted on the wall and across its openings, and the light they keep out of the room. */
import { COMMON } from "./common";

/** Draws the words on the page at a point, wherever a move has got to. */
export const WORDS = `
uniform sampler2D uStaying, uLeaving, uArriving;
uniform vec2 uGone, uHere; // progress, sideways offset
vec4 over(vec4 under, vec4 paint) { return paint + under * (1.0 - paint.a); } // premultiplied

// Painted words. New ones come into focus from left to right; old ones blur away the same way.
vec4 words(vec2 p) {
  vec2 at = (p - vec2(uHere.y, 0)) / PAGE;
  vec4 t = texture(uStaying, p / PAGE), sharp = texture(uArriving, at);
  float x = clamp(p.x / PAGE.x, 0.0, 1.0);
  if (uGone.x < 1.0) {
    float left = 1.0 - smoothstep(0.0, 1.0, uGone.x * 1.5 - x * 0.5);
    t = over(t, textureLod(uLeaving, (p - vec2(uGone.y, 0)) / PAGE, (1.0 - left) * 4.0) * left);
  }
  if (uHere.x > 0.0) {
    float here = smoothstep(0.0, 1.0, uHere.x * 1.6 - x * 0.6);
    t = over(t, (here < 1.0 ? textureLod(uArriving, at, (1.0 - here) * 5.0) : sharp) * here);
  }
  return t;
}
`;

/** The drawing of the holes less the words painted across them: where light gets into the room. */
export const LETTERED = `${COMMON}${WORDS}
out vec4 color;
void main() {
  vec2 p = REGION.xy + gl_FragCoord.xy / uSize * REGION.zw;
  color = vec4(hole(p, 0.0) * (1.0 - words(p).a), 1.0);
}`;
