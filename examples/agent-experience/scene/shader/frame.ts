/** The whole picture before it is developed: the wall, the floor that reflects it, and the air. */
import { FLOOR_MAPPING } from "./bounce";
import { COMMON } from "./common";

export const FRAME = `${COMMON}${FLOOR_MAPPING}
uniform sampler2D uWall, uAir, uSkylit, uSlab;
out vec4 color;

const float SCAN = 1500.0;

/** The wall as the floor sees it, blurred more the further it is from the floor. */
vec3 mirrored(vec2 p, float ds, float rough, vec2 tilt) {
  vec3 sum = vec3(0.0);
  float reach = ds * rough, total = 0.0;
  for (int i = -3; i <= 3; i++) {
    float o = float(i) / 3.0, w = 1.0 - 0.75 * abs(o);
    // A rough floor smears a reflection toward the viewer far more than sideways.
    vec2 q = vec2(p.x + tilt.x * ds * 0.5, uFloor - ds * (1.0 + tilt.y * 1.4) + o * reach * 0.75);
    if (q.y > uFloor - 0.5) q.y = 2.0 * uFloor - q.y - 1.0;
    vec2 uv = onScreen(q);
    float lod = log2(1.0 + reach * 0.22 / uView.x);
    sum += w * min(textureLod(uWall, uv, lod).rgb, vec3(6.0)) * (1.0 - smoothstep(0.94, 1.0, uv.y));
    total += w;
  }
  return sum / total;
}

vec3 ground(vec2 p, vec2 g, vec2 spread, vec4 t) {
  float ds = p.y - uFloor, z = g.y;
  vec2 tilt = (t.rg * 2.0 - 1.0);
  float albedo = 0.75 * pow(t.b, 2.2), rough = mix(0.10, 0.62, smoothstep(0.15, 0.75, t.a));
  // Saw cuts let the slab shrink without cracking.
  vec2 cut = vec2(960.0, 780.0), j = abs(fract(g / cut + vec2(0.31, 0.04)) - 0.5) * cut;
  vec2 wide = 1.0 + spread * 0.7;
  float joint = max(1.0 - smoothstep(wide.x, 2.0 * wide.x, j.x), 1.0 - smoothstep(wide.y, 2.0 * wide.y, j.y)) / (1.0 + 0.25 * max(wide.x, wide.y));

  vec3 sun = sunAt(vec2(g.x - uWalked, uFloor), z, 0.0) * sunColor * sunlight * SUN * uSun.y * slant();
  vec3 sky = textureLod(uSkylit, onFloorMap(vec2(g.x - uWalked, z)), 0.0).rgb;
  vec3 fill = mix(top, vec3(dot(mid, vec3(0.33))), 0.5) * ambient * 1.6;
  float corner = 1.0 - 0.75 * exp(-z / 22.0) - 0.20 * exp(-z / 160.0);
  vec3 c = albedo * (sun + (sky + fill) * corner) / PI;

  float facing = (p.y - uEye.y) / length(vec3(p - uEye, VIEWER));
  float shine = (0.04 + 0.96 * pow(1.0 - facing, 5.0)) * mix(1.0, 0.45, rough);
  c += mirrored(p, ds, rough, tilt * 0.10) * shine;
  return c * (1.0 - 0.8 * joint);
}

void main() {
  vec2 p = pageAt(gl_FragCoord.xy);
  tellTime(p.x);
  float y = max(p.y, uFloor + 0.75), w = (uFloor - uEye.y) / (y - uEye.y);
  vec2 g = vec2(uEye.x + (p.x - uEye.x) * w + uWalked, VIEWER * (1.0 - w));
  vec2 spread = fwidth(g);
  vec4 t = texture(uSlab, g / SCAN);
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 c = p.y < uFloor ? textureLod(uWall, uv, 0.0).rgb : ground(p, g, spread, t);
  // Five taps clear the dither out of the haze.
  vec2 e = 1.5 / vec2(textureSize(uAir, 0));
  vec3 air = 0.28 * texture(uAir, uv).rgb;
  air += 0.18 * (texture(uAir, uv + vec2(e.x, e.y * 0.4)).rgb + texture(uAir, uv + vec2(-e.x * 0.4, e.y)).rgb
               + texture(uAir, uv - vec2(e.x, e.y * 0.4)).rgb + texture(uAir, uv - vec2(-e.x * 0.4, e.y)).rgb);
  float far = p.y < uFloor ? VIEWER : VIEWER - g.y;
  color = vec4(c * exp(-far * haze * 0.00011) + air, 1.0);
}`;
