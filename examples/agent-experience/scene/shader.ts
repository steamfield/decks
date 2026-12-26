/**
 * A concrete room with holes in one wall and weather outside. The holes are a drawing (`uHoles`),
 * and that one drawing decides what is seen through the wall, what lands on the floor and where
 * the haze lights up. Coordinates are page pixels; depth runs from the wall (0) to the viewer.
 */
import { PAGE, REGION } from "./scene";

const float = (n: number) => n.toFixed(1);

export const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uHoles, uStaying, uLeaving, uArriving;
uniform vec4 uView;      // page pixels per fragment, page offset x and y, canvas height
uniform float uZoom, uWalked, uTime, uGrain;
uniform vec2 uGone, uHere; // progress, sideways offset
uniform float uFloor, uThick, uNear;
uniform vec2 uEye, uSun;
// The hour on either side of uEdge.
uniform float uEdge, uHaze[2], uAmbient[2], uSunlight[2], uGlow[2], uCloud[2], uStars[2];
uniform vec3 uTop[2], uMid[2], uLow[2], uSunColor[2];
float haze, ambient, sunlight, glow, cloud, stars;
vec3 top, mid, low, sunColor;
out vec4 color;

const float VIEWER = 1900.0; // distance from the wall to the viewer
const vec2 PAGE = vec2(${float(PAGE.width)}, ${float(PAGE.height)});
const vec4 REGION = vec4(${float(REGION.x)}, ${float(REGION.y)}, ${float(REGION.width)}, ${float(REGION.height)});
const float ABOVE = ${float(REGION.y + 10)}; // higher than this no hole can be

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
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.0;
    a *= 0.5;
  }
  return s;
}

// Board-marked panels, 480 by 440, with seams, tie holes and pits.
float concrete(vec2 p) {
  float s = 0.60 + 0.62 * (fbm(p * 0.0042 + 3.0) - 0.5)
                 + 0.36 * (fbm(p * vec2(0.021, 0.0052) + 11.0) - 0.5)
                 + 0.18 * (fbm(p * 0.09) - 0.5);
  vec2 q = vec2(mod(p.x, 480.0), mod(p.y, 440.0));
  s *= 0.90 + 0.20 * hash(floor(p / vec2(480.0, 440.0)) + 2.0);
  float seam = min(min(q.x, 480.0 - q.x), min(q.y, 440.0 - q.y));
  s *= 1.0 - 0.40 * (1.0 - smoothstep(0.6, 2.6, seam));
  float tie = length(abs(q - vec2(240.0, 220.0)) - vec2(150.0, 120.0));
  s *= mix(0.32, 1.0, smoothstep(6.0, 8.0, tie));
  s *= 1.0 + 0.22 * (1.0 - smoothstep(8.0, 11.0, tie)) * step(8.0, tie);
  s *= 1.0 - 0.30 * smoothstep(0.86, 0.95, noise(p * 0.19));
  return clamp(s, 0.05, 1.2);
}

vec3 hole(vec2 p, float lod) { return textureLod(uHoles, (p - REGION.xy) / REGION.zw, lod).rgb; }
float open(vec2 p) { vec3 m = hole(p, 0.0); return max(m.r, max(m.g, m.b)); }
// Four rotated taps hide the blockiness of a coarse mip.
vec3 soft(vec2 p, float lod) {
  float e = exp2(lod) * 0.8;
  return 0.25 * (hole(p + vec2(e, e * 0.4), lod) + hole(p + vec2(-e * 0.4, e), lod)
               + hole(p + vec2(-e, -e * 0.4), lod) + hole(p + vec2(e * 0.4, -e), lod));
}

vec3 sky(vec2 p) {
  float y = clamp(p.y / uFloor, 0.0, 1.0);
  vec3 c = mix(top, mid, smoothstep(0.0, 0.55, y));
  c = mix(c, low, smoothstep(0.45, 1.0, y));
  if (stars > 0.0) {
    vec2 g = p / 9.0;
    float h = hash(floor(g) + 9.0);
    float star = step(0.982, h) * smoothstep(0.34, 0.06, length(fract(g) - 0.5));
    c += stars * star * (0.55 + 0.45 * sin(uTime * 1.4 + h * 900.0)) * smoothstep(0.7, 0.1, y)
       * vec3(0.8, 0.9, 1.2);
  }
  float drift = fbm(vec2((p.x + uWalked) * 0.0016 - uTime * 0.012, p.y * 0.0052 + uTime * 0.003));
  c *= 1.0 + (0.62 * smoothstep(0.28, 0.75, drift) - 0.26) * cloud;
  vec2 sun = vec2(960.0 - uSun.x * 1500.0, uFloor - 60.0 - uSun.y * 560.0);
  float d = length((p - sun) * vec2(1.0, 1.25));
  return c + sunColor * (0.34 * exp(-d * d / 90000.0) + 0.22 * exp(-d / 420.0));
}
vec3 skyAverage(float y) {
  return mix(mid, low, smoothstep(0.2, 1.0, y / uFloor)) + sunColor * 0.12;
}

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

vec4 over(vec4 under, vec4 paint) { return paint + under * (1.0 - paint.a); } // premultiplied

// Painted words. New ones come into focus from left to right; old ones blur away the same way.
vec4 words(vec2 p) {
  vec4 t = texture(uStaying, p / PAGE);
  float x = clamp(p.x / PAGE.x, 0.0, 1.0);
  if (uGone.x < 1.0) {
    float left = 1.0 - smoothstep(0.0, 1.0, uGone.x * 1.5 - x * 0.5);
    t = over(t, textureLod(uLeaving, (p - vec2(uGone.y, 0)) / PAGE, (1.0 - left) * 4.0) * left);
  }
  if (uHere.x > 0.0) {
    float here = smoothstep(0.0, 1.0, uHere.x * 1.6 - x * 0.6);
    vec2 uv = (p - vec2(uHere.y, 0)) / PAGE;
    t = over(t, (here < 1.0 ? textureLod(uArriving, uv, (1.0 - here) * 5.0) : texture(uArriving, uv)) * here);
  }
  return t;
}

// What is seen through a hole: its lit sides, then the sky.
vec3 through(vec2 p, vec2 dir, float m, float grit) {
  float lo = 0.0, hit = 1.0, least = 1.0;
  for (int i = 1; i <= 18; i++) {
    float t = float(i) / 18.0, k = open(p + dir * uThick * t) / m;
    least = min(least, k);
    if (k < 0.5) { hit = t; break; }
    lo = t;
  }
  for (int i = 0; i < 5; i++) {
    float t = 0.5 * (lo + hit);
    if (open(p + dir * uThick * t) / m < 0.5) hit = t; else lo = t;
  }
  vec3 tint = hole(p, 0.0) / m;
  vec2 q = p + dir * uThick * hit, e = vec2(3.0, 0.0);
  vec2 n = vec2(open(q + e.xy) - open(q - e.xy), open(q + e.yx) - open(q - e.yx));
  n /= max(length(n), 0.01);
  float face = 0.42 + 0.40 * max(0.0, -n.y) + 0.50 * max(0.0, dot(n, normalize(uSun)));
  vec3 side = tint * (skyAverage(p.y) * 0.55 + sunColor * 0.30 * face) * face
            * (0.14 + 0.46 * hit) * (0.75 + 0.4 * grit);
  float back = smoothstep(0.1, 0.9, open(p + dir * uThick) / m);
  return mix(side, sky(p + dir * 900.0) * tint, least < 0.5 && lo < 0.95 ? 0.0 : back);
}

vec3 wall(vec2 p, out float clear) {
  float grit = concrete((p - vec2(960.0, 430.0)) / uNear + vec2(960.0 + uWalked, 430.0));
  vec3 near = (soft(p, 4.2) * 0.050 + soft(p, 6.0) * 0.060 + soft(p, 7.6) * 0.085) * glow;
  vec3 bounce = soft(vec2(p.x, mix(p.y, uFloor - 160.0, 0.55)), 8.2) * glow;
  float up = exp(-(uFloor - p.y) / 430.0);
  vec3 light = vec3(0.75, 0.85, 1.1) * ambient
             + (near + bounce * (0.16 + 0.42 * up)) * skyAverage(p.y) * 1.25
             + bounce * sunColor * 0.10 * up;
  float corner = 1.0 - 0.55 * exp(-(uFloor - p.y) / 18.0);
  vec3 c = light * grit * corner + soft(p, 3.0) * skyAverage(p.y) * 0.012;
  float m = open(p);
  if (m > 0.004) c = mix(c, through(p, (p - uEye) / VIEWER, m, grit), smoothstep(0.0, 1.0, m));
  vec4 t = words(p);
  vec3 lit = vec3(0.86) + min(near * skyAverage(p.y) * 5.0 + bounce * skyAverage(p.y) * 0.9, vec3(0.30));
  lit = mix(lit, vec3(1.0), smoothstep(0.02, 0.3, m));
  vec3 ink = pow(max(t.rgb / max(t.a, 0.001), 0.0), vec3(2.2));
  clear = 1.0 - 0.85 * t.a; // haze stays behind words, so they keep their contrast
  return c * (1.0 - t.a) + ink * t.a * lit * (0.93 + 0.12 * grit);
}

// Sunlight that reaches depth z through both faces of the wall, softer the further it has come.
vec3 sunAt(vec2 p, float z) {
  vec2 s = p - uSun * z;
  if (s.y < ABOVE) return vec3(0.0);
  float lod = log2(1.0 + z * 0.012);
  return soft(s, lod) * min(vec3(1.0), soft(s - uSun * uThick, lod) * 1.6);
}

vec3 ground(vec2 p, out float z) {
  float w = (uFloor - uEye.y) / (p.y - uEye.y);
  z = VIEWER * (1.0 - w);
  float x = uEye.x + (p.x - uEye.x) * w, ds = p.y - uFloor;
  vec2 g = vec2(x + uWalked, z);
  float slab = 0.66 + 0.62 * (fbm(g * vec2(0.0055, 0.008)) - 0.5) + 0.24 * (fbm(g * 0.05) - 0.5);
  vec2 joint = abs(fract(g / vec2(640.0, 520.0) + vec2(0.5, 0.02)) - 0.5) * vec2(640.0, 520.0);
  slab *= 1.0 - 0.35 * (1.0 - smoothstep(0.8, 3.0 + z * 0.002, min(joint.x, joint.y)));
  vec3 sun = sunAt(vec2(x, uFloor), z);
  vec3 spill = soft(vec2(x, uFloor - 60.0 - z * 0.45), clamp(log2(30.0 + z * 0.8), 3.0, 8.6));
  vec3 light = vec3(0.7, 0.8, 1.1) * ambient * 0.8 + sun * sunColor * sunlight * (0.85 + 0.3 * slab)
             + spill * skyAverage(uFloor * 0.8) * 0.42 * exp(-z / 900.0);
  // Damp patches reflect the wall sharply, the rest of the slab only as a smear.
  float damp = smoothstep(0.50, 0.72, fbm(g * vec2(0.0021, 0.0034) + 4.0));
  vec2 wobble = (vec2(fbm(g * 0.028), fbm(g * 0.028 + 31.0)) - 0.5) * vec2(20.0, 44.0)
              * smoothstep(0.0, 160.0, ds) * mix(1.0, 0.25, damp);
  vec2 mirror = vec2(p.x, 2.0 * uFloor - p.y) + wobble;
  float blur = clamp(log2(1.5 + ds * mix(0.16, 0.03, damp)), 0.3, 6.0);
  float facing = (uFloor - uEye.y) / length(vec3(x - uEye.x, uFloor - uEye.y, VIEWER - z));
  float shine = mix(0.10, 0.40, pow(1.0 - clamp(facing, 0.0, 1.0), 2.2)) * mix(0.75, 1.6, damp);
  vec3 seen = mirror.y > ABOVE ? soft(mirror, blur) * skyAverage(mirror.y) * 1.15 : vec3(0.0);
  return (light * slab * 0.36 + seen * shine) * (1.0 - 0.55 * exp(-ds / 10.0));
}

// Walks back along the line of sight and asks, at each step, whether that air can see the sun.
vec3 shafts(vec2 p, float from, float jitter) {
  vec3 air = vec3(0.0);
  const int STEPS = 48;
  const float FAR = 1500.0;
  // A step can pass a whole slit, so each reads as wide a patch of the wall as it moves across.
  vec2 stride = ((uEye - p) / VIEWER - uSun) * (FAR - from) / float(STEPS);
  float wide = log2(max(1.0, 0.5 * length(stride)));
  for (int i = 0; i < STEPS; i++) {
    float z = mix(from, FAR, (float(i) + jitter) / float(STEPS));
    vec2 q = p + (uEye - p) * (z / VIEWER);
    vec2 s = q - uSun * z;
    if (q.y > uFloor || s.y < ABOVE) continue;
    float dense = 0.35 + 1.15 * noise(vec2((q.x + uWalked) * 0.0034 + uTime * 0.05,
                                           q.y * 0.005 - uTime * 0.02 + z * 0.0031));
    air += hole(s, max(wide, 2.2 + z * 0.0012)) * dense * exp(-z * 0.0011);
  }
  return air * (FAR - from) / float(STEPS) * 0.00085 * haze;
}

// Dust that only shows where the air is lit.
vec3 dust(vec2 p, vec3 air) {
  vec3 c = vec3(0.0);
  if (dot(air, vec3(0.4)) < 0.002) return c;
  for (int k = 0; k < 2; k++) {
    float n = float(k), size = k == 0 ? 46.0 : 78.0;
    vec2 u = (p + vec2(uWalked + uTime * (4.0 + 3.0 * n), -uTime * (2.5 + 2.0 * n))) / size + n * 17.0;
    float h = hash(floor(u));
    if (h < 0.80) continue;
    vec2 r = fract(u) - 0.5 - 0.32 * vec2(sin(uTime * 0.4 + h * 40.0), cos(uTime * 0.31 + h * 70.0));
    c += sunColor * air * 2.6 * smoothstep(1.7 + 1.6 * h, 0.2, length(r) * size)
       * (0.5 + 0.5 * sin(uTime * 0.8 + h * 90.0));
  }
  return c;
}

void main() {
  vec2 screen = vec2(gl_FragCoord.x, uView.w - gl_FragCoord.y) * uView.x - uView.yz;
  vec2 ahead = vec2(960.0, 430.0);
  vec2 p = ahead + (screen - ahead) / uZoom;
  tellTime(p.x);
  float jitter = hash(gl_FragCoord.xy + fract(uTime) * 61.0), z = 0.0, clear = 1.0;
  vec3 c = p.y < uFloor ? wall(p, clear) : ground(p, z);
  vec3 air = shafts(p, z, jitter);
  c += air * sunColor * clear + dust(p, air);
  vec2 v = (screen - vec2(960.0, 540.0)) / vec2(1300.0, 900.0);
  c *= 1.0 - 0.38 * min(dot(v, v), 1.6);
  c = pow(aces(c * 1.05), vec3(1.0 / 2.2));
  color = vec4(c + (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.014 * uGrain, 1.0);
}`;
