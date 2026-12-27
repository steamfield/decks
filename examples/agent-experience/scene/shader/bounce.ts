/** Light that has landed once and goes on: onto the floor, and from the floor back up the wall. */
import { COMMON } from "./common";

/** Texels of each map. Bounced light has no detail, so they are small enough to redo every frame. */
export const FLOOR_MAP = { width: 96, height: 48 } as const;
export const WALL_MAP = { width: 64, height: 36 } as const;

/** Across the wall and, with more detail near the wall, out into the room. */
export const FLOOR_MAPPING = `
vec2 floorAt(vec2 uv) { return vec2(REGION.x + uv.x * REGION.z, uv.y * uv.y * DEEP); }
vec2 onFloorMap(vec2 g) { return vec2((g.x - REGION.x) / REGION.z, sqrt(max(g.y, 0.0) / DEEP)); }
`;

/** What reaches each part of the floor: the sun, and the sky seen through every hole from there. */
export const ONTO_FLOOR = `${COMMON}${FLOOR_MAPPING}
layout(location = 0) out vec4 sunny;
layout(location = 1) out vec4 skylit;
void main() {
  vec2 g = floorAt(gl_FragCoord.xy / uSize);
  tellTime(g.x);
  sunny = vec4(sunAt(vec2(g.x, uFloor), g.y, 4.5) * sunColor * sunlight * SUN * uSun.y * slant(), 1.0);
  const int ACROSS = 36, DOWN = 20;
  vec2 cell = vec2(REGION.z / float(ACROSS), (uFloor - REGION.y) / float(DOWN));
  float lod = log2(cell.x), z = max(g.y, 12.0);
  vec3 sum = vec3(0.0);
  for (int j = 0; j < DOWN; j++) {
    float y = REGION.y + (float(j) + 0.5) * cell.y, dy = uFloor - y;
    vec3 sky = skyAt(y);
    for (int i = 0; i < ACROSS; i++) {
      float x = REGION.x + (float(i) + 0.5) * cell.x, dx = x - g.x;
      float r2 = dx * dx + dy * dy + z * z;
      // A deep hole is narrower from the side.
      sum += hole(vec2(x, y), lod) * sky * dy * z / (r2 * r2) * smoothstep(0.0, 0.5, z / sqrt(r2));
    }
  }
  skylit = vec4(sum * cell.x * cell.y, 1.0);
}`;

/** What the lit floor sends back up to each part of the wall. */
export const ONTO_WALL = `${COMMON}${FLOOR_MAPPING}
uniform sampler2D uSunny, uSkylit;
out vec4 color;
void main() {
  vec2 p = REGION.xy + gl_FragCoord.xy / uSize * REGION.zw;
  float dy = max(uFloor - p.y, 14.0);
  const int ACROSS = 32, OUT = 16;
  vec3 sum = vec3(0.0);
  for (int j = 0; j < OUT; j++) {
    float v = (float(j) + 0.5) / float(OUT), z = v * v * DEEP, dz = 2.0 * v * DEEP / float(OUT);
    for (int i = 0; i < ACROSS; i++) {
      vec2 uv = vec2((float(i) + 0.5) / float(ACROSS), v);
      float dx = REGION.x + uv.x * REGION.z - p.x, r2 = dx * dx + dy * dy + z * z;
      vec3 lit = textureLod(uSunny, uv, 1.0).rgb + textureLod(uSkylit, uv, 1.0).rgb;
      sum += lit * dy * z / (r2 * r2) * dz;
    }
  }
  color = vec4(sum * REGION.z / float(ACROSS) * 0.34 / PI, 1.0);
}`;
