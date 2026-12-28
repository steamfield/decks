/** Haze: how much sunlight the air between the wall, the floor and the viewer sends this way. */
import { COMMON } from "./common";

export const AIR = `${COMMON}
uniform float uFrame;
out vec4 color;
void main() {
  vec2 p = pageAt(gl_FragCoord.xy);
  tellTime(p.x);
  float from = 0.0;
  if (p.y > uFloor) from = VIEWER * (1.0 - (uFloor - uEye.y) / (p.y - uEye.y));
  const int STEPS = 40;
  const float FAR = 1750.0;
  float jitter = fract(dither(gl_FragCoord.xy) + uFrame * 0.61803);
  float stride = (FAR - from) / float(STEPS);
  vec2 moved = ((uEye - p) / VIEWER - uSun) * stride;
  // A step can pass a whole slit, so each reads as wide a patch of the wall as it moves across.
  float wide = log2(max(1.0, 0.6 * length(moved)));
  vec3 air = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    float z = from + (float(i) + jitter) * stride;
    vec2 q = p + (uEye - p) * (z / VIEWER), s = q - uSun * z;
    if (q.y > uFloor || s.y < ABOVE) continue;
    float dense = 0.72 + 0.56 * noise(vec2((q.x + uWalked) * 0.0019 + uTime * 0.03,
                                           q.y * 0.0027 - uTime * 0.012 + z * 0.0017));
    vec3 lit = min(passing(s, max(wide, log2(2.0 + z * DISC))), hole(s - uSun * uThick, max(wide, log2(2.0 + z * DISC))));
    air += lit * dense * exp(-z * 0.00035);
  }
  float c = dot(normalize(vec3(uEye - p, VIEWER)), normalize(vec3(uSun, 1.0)));
  color = vec4(air * stride * haze * 0.00030 * onward(c) * sunColor * sunlight * SUN, 1.0);
}`;
