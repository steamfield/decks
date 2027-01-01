/**
 * What every pass of the room knows: where things are, what hour it is and how light travels.
 *
 * The room is a wall with holes in it, a floor and weather outside. Coordinates are page pixels, and
 * a page pixel is about 4 mm; depth runs from the wall (0) to the viewer. Light is linear. The holes
 * are a drawing (`uHoles`), and that one drawing decides what is seen through the wall, what lands on
 * the floor and where the haze lights up. Words painted across a hole are flush with the wall's face
 * and keep light out of the room: a second drawing, `uPassing`, is the holes less those words.
 */
import { AHEAD, PAGE, REGION } from "../scene";

const float = (n: number) => n.toFixed(1);

export const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const COMMON = `#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uHoles, uPassing;
uniform vec4 uView;      // page pixels per fragment, page offset x and y, canvas height
uniform vec2 uSize;      // fragments across and down this pass
uniform float uZoom, uWalked, uTime;
uniform float uFloor, uThick, uNear;
uniform vec2 uEye, uSun;
// The hour on either side of uEdge.
uniform float uEdge, uHaze[2], uAmbient[2], uSunlight[2], uGlow[2], uCloud[2], uStars[2];
uniform vec3 uTop[2], uMid[2], uLow[2], uSunColor[2];
float haze, ambient, sunlight, glow, cloud, stars;
vec3 top, mid, low, sunColor;

const float PI = 3.14159265;
const float VIEWER = 1900.0; // distance from the wall to the viewer
const float DEEP = 2600.0;   // how far into the room light is followed
const vec2 PAGE = vec2(${float(PAGE.width)}, ${float(PAGE.height)});
const vec4 REGION = vec4(${float(REGION.x)}, ${float(REGION.y)}, ${float(REGION.width)}, ${float(REGION.height)});
const float ABOVE = ${float(REGION.y + 10)}; // higher than this no hole can be
const vec2 AHEAD = vec2(${float(AHEAD.x)}, ${float(AHEAD.y)});
/** Sunlight falling square on a surface, for each unit of the sun's colour. */
const float SUN = 12.0;
const float SKY = 3.2;

void tellTime(float x) {
  float after = smoothstep(uEdge - 200.0, uEdge + 200.0, x);
  haze = mix(uHaze[0], uHaze[1], after);
  ambient = mix(uAmbient[0], uAmbient[1], after);
  sunlight = mix(uSunlight[0], uSunlight[1], after);
  glow = mix(uGlow[0], uGlow[1], after);
  cloud = mix(uCloud[0], uCloud[1], after);
  stars = mix(uStars[0], uStars[1], after);
  top = mix(uTop[0], uTop[1], after);
  mid = mix(uMid[0], uMid[1], after);
  low = mix(uLow[0], uLow[1], after);
  sunColor = mix(uSunColor[0], uSunColor[1], after);
}

/** The point of the page a fragment shows, and back again. */
vec2 pageAt(vec2 frag) {
  vec2 screen = vec2(frag.x, uView.w - frag.y) * uView.x - uView.yz;
  return AHEAD + (screen - AHEAD) / uZoom;
}
vec2 onScreen(vec2 p) {
  vec2 screen = AHEAD + (p - AHEAD) * uZoom + uView.yz;
  return vec2(screen.x / uView.x / uSize.x, 1.0 - screen.y / (uView.x * uView.w));
}

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
/** An even spread of values over neighbouring fragments, which a small blur averages away. */
float dither(vec2 frag) {
  return fract(52.9829189 * fract(dot(frag, vec2(0.06711056, 0.00583715))));
}

vec3 drawn(sampler2D drawing, vec2 p, float lod) { return textureLod(drawing, (p - REGION.xy) / REGION.zw, lod).rgb; }
/** The wall's holes, and what is left of them once words are painted across. */
vec3 hole(vec2 p, float lod) { return drawn(uHoles, p, lod); }
vec3 passing(vec2 p, float lod) { return drawn(uPassing, p, lod); }
float most(vec3 c) { return max(c.r, max(c.g, c.b)); }
float open(vec2 p) { return most(hole(p, 0.0)); }
// Four rotated taps hide the blockiness of a coarse mip.
vec3 soft(sampler2D drawing, vec2 p, float lod) {
  float e = exp2(lod) * 0.8;
  return 0.25 * (drawn(drawing, p + vec2(e, e * 0.4), lod) + drawn(drawing, p + vec2(-e * 0.4, e), lod)
               + drawn(drawing, p + vec2(-e, -e * 0.4), lod) + drawn(drawing, p + vec2(e * 0.4, -e), lod));
}

/** The sky's own light at a height on the wall, with no weather in it. */
vec3 skyAt(float y) {
  float h = clamp(y / uFloor, 0.0, 1.0);
  return SKY * mix(mix(top, mid, smoothstep(0.0, 0.55, h)), low, smoothstep(0.45, 1.0, h));
}

/** The sun is a disc, so a hole's edge gets softer the further its light has come. */
const float DISC = 0.012;
vec3 sunAt(vec2 p, float z, float least) {
  vec2 s = p - uSun * z;
  if (s.y < ABOVE) return vec3(0.0);
  float lod = max(least, log2(1.0 + z * DISC));
  // It has to clear both faces of the wall.
  return min(soft(uPassing, s, lod), soft(uHoles, s - uSun * uThick, lod));
}
float slant() { return 1.0 / length(vec3(uSun, 1.0)); }

/** Fog scatters light mostly onward, so shafts are brightest looking toward the sun. */
float onward(float c) {
  const float G = 0.62;
  return (1.0 - G * G) / (4.0 * PI * pow(1.0 + G * G - 2.0 * G * c, 1.5));
}
`;
