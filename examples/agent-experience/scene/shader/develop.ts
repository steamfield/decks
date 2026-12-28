/** The camera: glare, exposure, film response and grain, then the words painted on the wall. */
import { COMMON } from "./common";
import { WORDS } from "./words";

export const DEVELOP = `${COMMON}${WORDS}
uniform sampler2D uPicture, uStone;
uniform float uGrain, uPaint;
out vec4 color;

// AgX, by Troy Sobotka, with the fitted curve from three.js. It lets a bright colour go pale, as film does.
const mat3 INTO = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995,
                       0.0951212405381588, 0.761241990602591, 0.0767994186031903,
                       0.0482516061458583, 0.101439036467562, 0.811302368396859);
const mat3 BACK = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826,
                       -0.11060664309660323, 1.157823702216272, -0.11060664309660294,
                       -0.016493938717834573, -0.016493938717834257, 1.2519364065950405);
const mat3 WIDE = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956);
const mat3 NARROW = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187);
vec3 curve(vec3 x) {
  vec3 x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 film(vec3 c) {
  c = INTO * (WIDE * c);
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / (4.026069 + 12.47393), 0.0, 1.0);
  c = curve(c);
  float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(grey), pow(max(c, 0.0), vec3(1.28)), 1.32), 0.0);
  return clamp(NARROW * pow(max(BACK * c, 0.0), vec3(2.2)), 0.0, 1.0);
}

vec3 haloed(vec2 uv, float lod) {
  vec2 e = exp2(lod) * 0.8 / uSize;
  return 0.25 * (textureLod(uPicture, uv + vec2(e.x, e.y * 0.4), lod).rgb + textureLod(uPicture, uv + vec2(-e.x * 0.4, e.y), lod).rgb
               + textureLod(uPicture, uv - vec2(e.x, e.y * 0.4), lod).rgb + textureLod(uPicture, uv - vec2(-e.x * 0.4, e.y), lod).rgb);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uSize, p = pageAt(gl_FragCoord.xy);
  vec3 c = textureLod(uPicture, uv, 0.0).rgb;
  // Bright light spreads a little in any lens: tightly, and in a wide faint veil.
  float s = log2(uSize.x / 1920.0);
  vec3 halo = 0.34 * haloed(uv, 2.6 + s) + 0.26 * haloed(uv, 4.2 + s) + 0.22 * haloed(uv, 5.8 + s) + 0.18 * haloed(uv, 7.4 + s);
  c = mix(c, halo, 0.07);
  vec2 v = (uv - 0.5) * uSize / uSize.x;
  float edge = 1.0 / (1.0 + 0.9 * dot(v, v));
  c = film(c * edge * edge);
  c = pow(c, vec3(1.0 / 2.2));
  vec4 t = words(p) * uPaint;
  vec4 stone = texture(uStone, (p + vec2(uWalked, 0.0)) / 1000.0);
  float paint = t.a * (0.70 + 0.30 * smoothstep(0.12, 0.30, stone.b));
  vec3 ink = t.rgb / max(t.a, 0.001);
  c = mix(c, ink * (0.955 + 0.10 * stone.b), paint);
  float g = hash(gl_FragCoord.xy + fract(uTime) * 61.0) + hash(gl_FragCoord.yx + fract(uTime) * 37.0) - 1.0;
  color = vec4(c + g * uGrain * 0.013 * (0.35 + 0.65 * (1.0 - dot(c, vec3(0.33)))), 1.0);
}`;
