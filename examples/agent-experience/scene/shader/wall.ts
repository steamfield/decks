/** The wall: its concrete, the cut faces of its holes, the sky beyond them, and its niches. */
import { COMMON } from "./common";

export const WALL = `${COMMON}
uniform sampler2D uStone, uBounce, uNiches;
uniform vec2 uGone, uHere; // progress, sideways offset
out vec4 color;

/** A page pixel is 4 mm, so one repeat of the scan is 4 m of wall. */
const float SCAN = 1000.0;
const vec2 PANEL = vec2(480.0, 520.0);
/** A corner of one panel, set so that seams and ties stay clear of the screen's edges and most words. */
const vec2 CORNER = vec2(240.0, 450.0);
const vec2 TIES = vec2(150.0, 150.0);
/** How far a shut opening's shutter sits behind the wall's face. */
const float NICHE = 36.0;
/** The ways most of the room's own light comes: down from the ceiling and up off the floor. */
const vec3 FROM_ABOVE = vec3(-0.212, -0.888, 0.405);
const vec3 FROM_BELOW = vec3(0.0, 0.80, 0.60);

struct Stone { float albedo; vec3 normal; float shade; };

vec4 scan(vec2 p, vec2 shift, vec2 dx, vec2 dy) {
  return textureGrad(uStone, (p + shift) / SCAN, dx / SCAN, dy / SCAN);
}
float albedoOf(float brightness) { return 2.5 * pow(brightness, 2.2); }

/** Whether a letter stands here. The drawing's alpha is 0 where one covers its opening. */
bool standingAt(vec2 p) { return textureLod(uHoles, (p - REGION.xy) / REGION.zw, 0.0).a < 0.5; }

/** The face of a standing letter: one piece of concrete, with none of the wall's seams or ties. */
Stone letterAt(vec2 p, vec2 dx, vec2 dy) {
  vec4 t = scan(p, vec2(0.0), dx, dy);
  return Stone(albedoOf(t.b), normalize(vec3((t.rg * 2.0 - 1.0) * vec2(1.0, -1.0) * 1.35, 1.0)), 1.0);
}

/** Concrete cast against plywood panels, held by ties that leave a cone in the face. */
Stone faceAt(vec2 p, vec2 dx, vec2 dy) {
  vec2 cell = floor((p - CORNER) / PANEL), q = p - CORNER - cell * PANEL;
  vec2 pick = vec2(hash(cell + 2.0), hash(cell + 7.0));
  // Each panel is its own piece of the scan, so nothing repeats.
  vec4 t = scan(p, floor(pick * 16.0) / 16.0 * SCAN, dx, dy);
  Stone s;
  s.normal = vec3((t.rg * 2.0 - 1.0) * vec2(1.0, -1.0) * 1.35, 1.0);
  s.albedo = albedoOf(t.b) * (0.90 + 0.20 * pick.x);
  s.shade = 1.0;
  // No two panels sit quite flat to each other.
  s.normal.xy += (pick - 0.5) * vec2(0.05, 0.07);

  float px = max(length(dx), length(dy));
  vec2 gap = min(q, PANEL - q), side = sign(PANEL * 0.5 - q);
  vec2 joint = 1.0 - smoothstep(vec2(1.1), vec2(1.1 + 1.3 + px), gap);
  s.normal.xy += joint * side * -vec2(0.9, 1.1);
  s.shade *= 1.0 - 0.72 * max(joint.x, joint.y);
  s.shade *= 1.0 - 0.10 * exp(-min(gap.x, gap.y) / 9.0);

  vec2 tie = abs(q - PANEL * 0.5) - TIES;
  tie *= sign(q - PANEL * 0.5);
  float r = length(tie);
  float cone = 1.0 - smoothstep(8.6 - px, 8.6 + px, r), plug = 1.0 - smoothstep(5.0 - px, 5.0 + px, r);
  s.normal.xy -= tie / max(r, 0.5) * 1.5 * (cone - plug);
  // Light comes down the wall, so the top of the cone is in its own shadow.
  s.shade *= mix(1.0, mix(0.55, 0.30, smoothstep(-2.0, 5.0, -tie.y)), cone);
  s.normal = normalize(s.normal);
  return s;
}

/** Light that washes down the wall from a slot in the ceiling, and what comes back off the floor. */
vec3 washAt(vec2 p) {
  float fall = 1.0 / (1.0 + pow(max(p.y + 330.0, 0.0) / 620.0, 2.0));
  float uneven = 0.82 + 0.36 * noise(vec2((p.x + uWalked) * 0.0021, 3.0));
  vec3 cool = mix(skyAt(uFloor * 0.25), vec3(dot(skyAt(uFloor * 0.4), vec3(0.3, 0.5, 0.2))), 0.62);
  return cool * ambient * 34.0 * fall * uneven / FROM_ABOVE.z;
}
vec3 bouncedAt(vec2 p) { return textureLod(uBounce, (p - REGION.xy) / REGION.zw, 0.0).rgb / FROM_BELOW.z; }

vec3 faceLight(vec2 p, vec3 n) {
  vec3 wash = washAt(p) * max(dot(n, FROM_ABOVE), 0.0), bounced = bouncedAt(p) * max(dot(n, FROM_BELOW), 0.0);
  // Lit haze is a faint light of its own.
  vec3 air = (soft(uHoles, p, 6.6) + soft(uHoles, p + vec2(0.0, -60.0), 7.8)) * skyAt(p.y) * 0.055 * glow;
  return wash + bounced + air;
}

vec3 sky(vec2 p) {
  vec3 c = skyAt(p.y);
  if (stars > 0.0) {
    vec2 g = p / 9.0;
    float h = hash(floor(g) + 9.0), star = step(0.985, h) * (1.0 - smoothstep(0.04, 0.30, length(fract(g) - 0.5)));
    c += stars * star * (0.7 + 0.3 * sin(uTime * 1.4 + h * 900.0)) * (1.0 - smoothstep(0.1, 0.6, p.y / uFloor))
       * vec3(0.8, 0.9, 1.2);
  }
  // The lens is focused on the wall, so clouds are only soft changes of light.
  vec2 q = vec2((p.x + uWalked) * 0.0011 - uTime * 0.010, p.y * 0.0026 + uTime * 0.002);
  float drift = 0.6 * noise(q) + 0.28 * noise(q * 2.3 + 5.0) + 0.12 * noise(q * 5.1 + 9.0);
  c *= 1.0 + (0.22 * smoothstep(0.20, 0.80, drift) - 0.10) * cloud;
  vec2 sun = vec2(960.0 - uSun.x * 1500.0, uFloor - 60.0 - uSun.y * 560.0);
  float d = length((p - sun) * vec2(1.0, 1.25));
  return c + sunColor * SKY * (0.30 * exp(-d * d / 90000.0) + 0.20 * exp(-d / 420.0));
}

/** The way out of the wall at a cut edge, along its face. */
vec2 outward(vec2 q) {
  vec2 e = vec2(2.0, 0.0);
  vec2 n = vec2(open(q + e.xy) - open(q - e.xy), open(q + e.yx) - open(q - e.yx));
  n += 0.35 * vec2(most(hole(q + 3.0 * e.xy, 1.5)) - most(hole(q - 3.0 * e.xy, 1.5)),
                   most(hole(q + 3.0 * e.yx, 1.5)) - most(hole(q - 3.0 * e.yx, 1.5)));
  return n / max(length(n), 0.001);
}

/** The cut face of a hole, at \`depth\` behind the wall's own face. */
vec3 cutFace(vec2 q, float depth, float m, vec3 tint, vec2 dir, float px) {
  vec2 n = outward(q), along = vec2(-n.y, n.x);
  // The scan runs along the edge and into the wall.
  float stretch = px / max(abs(dot(dir, n)), 0.02), upright = smoothstep(0.35, 0.65, abs(n.x));
  vec4 t = mix(scan(vec2(q.x + uWalked, depth), vec2(411.0, 173.0), vec2(px, 0.0), vec2(0.0, stretch)).grba,
               scan(vec2(depth, q.y), vec2(411.0, 173.0), vec2(stretch, 0.0), vec2(0.0, px)), upright);
  vec2 relief = (t.rg * 2.0 - 1.0) * 1.2;
  vec3 normal = normalize(vec3(n + along * relief.y, relief.x));
  float albedo = albedoOf(t.b) * 0.85;

  // The sun, where the outer edge does not hide it.
  float lit = 1.0, left = uThick - depth;
  int steps = int(clamp(left * length(uSun) / 2.0, 1.0, 36.0));
  for (int i = 1; i <= steps && lit > 0.0; i++) {
    float s = left * float(i) / float(steps);
    lit = min(lit, smoothstep(0.30, 0.70, most(hole(q + n * 1.6 - uSun * s, log2(1.0 + s * DISC))) / m));
  }
  vec3 toSun = vec3(-uSun, -1.0) * slant();
  vec3 sun = sunColor * sunlight * SUN * lit * max(dot(normal, toSun), 0.0);

  // The sky, narrowed by the facing side of the hole.
  float across = 4.0, free = 1.0;
  for (int i = 0; i < 7; i++) {
    float d = 6.0 * exp2(float(i));
    free *= smoothstep(0.15, 0.85, most(hole(q + n * d * 1.5, float(i) + 1.6)) / m);
    across += d * free;
  }
  float seen = 0.5 * (1.0 - left / sqrt(left * left + across * across));
  float inside = 0.5 * (1.0 - depth / sqrt(depth * depth + across * across));
  vec3 outside = mix(skyAt(uFloor * 0.85), skyAt(uFloor * 0.15), 0.5 - 0.5 * n.y);
  outside = mix(outside, skyAt(q.y), 0.4);
  vec3 light = PI * outside * seen;
  light += (bouncedAt(q) * FROM_BELOW.z + PI * 0.02 * outside) * inside * 2.0;
  // Between two pale faces light goes back and forth.
  float again = clamp(1.0 - seen - inside, 0.0, 0.9);
  light += (PI * outside * 0.32 + sunColor * sunlight * SUN * 0.10) * again * (0.35 + 0.65 * depth / uThick);
  // The outer and inner arrises are worn, and corners are dirty.
  float worn = (1.0 - smoothstep(0.0, 3.5, depth)) * 0.25;
  return tint * albedo * (sun + light) * (1.0 + worn) / PI;
}

/** What is seen through a hole: its cut face, or the sky. */
vec3 through(vec2 p, float m, float px) {
  vec2 dir = (p - uEye) / VIEWER;
  vec3 tint = hole(p, 0.0) / m;
  float lo = 0.0, hit = 2.0;
  // Steps are about a page pixel long, so none jumps over a corner.
  int steps = int(clamp(length(dir) * uThick, 6.0, 48.0));
  for (int i = 1; i <= steps; i++) {
    float t = float(i) / float(steps);
    if (open(p + dir * uThick * t) / m < 0.5) { hit = t; break; }
    lo = t;
  }
  if (hit > 1.0) return sky(p + dir * 900.0) * tint;
  for (int i = 0; i < 6; i++) {
    float t = 0.5 * (lo + hit);
    if (open(p + dir * uThick * t) / m < 0.5) hit = t; else lo = t;
  }
  return cutFace(p + dir * uThick * hit, hit * uThick, m, tint, dir, px);
}

/** Where niches are, for the ones that stay, leave and arrive. */
vec3 nichesAt(vec2 p, float lod) {
  return vec3(textureLod(uNiches, p / PAGE, lod).r, textureLod(uNiches, (p - vec2(uGone.y, 0.0)) / PAGE, lod).g,
              textureLod(uNiches, (p - vec2(uHere.y, 0.0)) / PAGE, lod).b);
}

/** Inside a niche of some depth: its sides, or the steel shutter at the back of it. */
vec3 inNiche(vec2 p, vec3 which, float depth, float px) {
  vec2 dir = (p - uEye) / VIEWER;
  float at = 1.0;
  for (int i = 1; i <= 24; i++) {
    float t = float(i) / 24.0;
    if (dot(nichesAt(p + dir * depth * t, 0.0), which) < 0.5) { at = t - 0.5 / 24.0; break; }
  }
  float deep = depth * at;
  vec2 q = p + dir * deep;
  // Light has to come in through the mouth. The slot and the floor are both broad, so their shadows are soft.
  float soften = log2(1.0 + deep * 0.45);
  float above = dot(nichesAt(q + FROM_ABOVE.xy / FROM_ABOVE.z * deep, soften), which);
  float below = dot(nichesAt(q + FROM_BELOW.xy / FROM_BELOW.z * deep, soften + 1.0), which);
  float mouth = dot(nichesAt(q, log2(2.0 + deep * 1.6)), which);
  vec3 n = vec3(0.0, 0.0, 1.0);
  float albedo;
  if (at < 1.0) {
    vec2 e = vec2(2.5, 0.0);
    vec2 edge = vec2(dot(nichesAt(q + e.xy, 1.0) - nichesAt(q - e.xy, 1.0), which),
                     dot(nichesAt(q + e.yx, 1.0) - nichesAt(q - e.yx, 1.0), which));
    n = vec3(edge / max(length(edge), 0.001), 0.0);
    bool upright = abs(n.x) > abs(n.y);
    vec4 t = scan(vec2(deep, upright ? q.y : q.x + uWalked), vec2(97.0, 611.0), vec2(px, 0.0), vec2(0.0, px));
    albedo = albedoOf(t.b) * 0.85;
    n = normalize(n + vec3(0.0, 0.0, 0.25) + vec3(t.rg * 2.0 - 1.0, 0.0) * 0.4);
  } else {
    vec4 t = scan(vec2(q.y * 0.7, (q.x + uWalked) * 2.6), vec2(163.0, 148.0), vec2(0.7 * px, 0.0), vec2(0.0, 2.6 * px));
    albedo = 0.055 + 0.05 * t.b;
    n = normalize(vec3((t.rg * 2.0 - 1.0) * 0.35, 1.0));
  }
  vec3 wash = washAt(q), bounced = bouncedAt(q);
  vec3 light = wash * max(dot(n, FROM_ABOVE), 0.0) * above + bounced * max(dot(n, FROM_BELOW), 0.0) * below;
  light += (wash * FROM_ABOVE.z + bounced * FROM_BELOW.z) * 0.22 * mouth;
  return albedo * light / PI;
}

void main() {
  vec2 p = pageAt(gl_FragCoord.xy);
  float px = uView.x / uZoom;
  tellTime(p.x);
  vec2 w = (p - AHEAD) / uNear + AHEAD + vec2(uWalked, 0.0);
  vec2 dx = vec2(px / uNear, 0.0), dy = vec2(0.0, px / uNear);
  if (p.y > uFloor + 2.0 * px) { color = vec4(0.0); return; }

  // Shuttering never leaves a perfect edge: it wanders a little, and here and there a chip is gone.
  vec2 rag = vec2(noise(w * 0.05), noise(w * 0.05 + 40.0)) - 0.5;
  rag += 2.6 * (vec2(noise(w * 0.24 + 9.0), noise(w * 0.24 + 70.0)) - 0.5) * smoothstep(0.86, 0.98, noise(w * 0.035 + 3.0));
  p += rag * 0.9;
  float m = open(p), clear = 0.0;
  vec2 way = vec2(0.0);
  float close = most(hole(p, 2.0));
  if (close > 0.004 && close < 0.996) {
    way = outward(p);
    // The drawing has one texel to a page pixel. Its edges are sharper than that.
    float full = max(open(p + way * 2.0), m);
    if (full > 0.004) clear = clamp((m / full - 0.5) / max(0.7 * px, 0.35) + 0.5, 0.0, 1.0);
    if (clear > 0.0) m = max(m, full);
  } else if (m > 0.004) clear = 1.0;

  vec3 c = vec3(0.0);
  if (clear < 1.0) {
    Stone s;
    if (standingAt(p)) s = letterAt(w, dx, dy);
    else s = faceAt(w, dx, dy);
    vec3 n = s.normal;
    // The arris is rubbed down a little and catches the light from the hole.
    float arris = smoothstep(0.05, 0.42, most(hole(p, 1.0))) * step(0.001, close);
    vec3 e = faceLight(p, normalize(n + vec3(way * 0.9 * arris, 0.0)));
    float seen = 0.5 * (1.0 - uThick / sqrt(uThick * uThick + 1600.0));
    e += PI * skyAt(p.y) * arris * (0.05 + 0.6 * seen);
    float corner = 1.0 - 0.60 * exp(-(uFloor - p.y) / 16.0) - 0.22 * exp(-(uFloor - p.y) / 90.0);
    c = s.albedo * s.shade * corner * e / PI;

    // How deep the niches of each part of a move are now. One that is still flush hides none of the others.
    vec3 far = vec3(1.0, 1.0 - smoothstep(0.0, 1.0, uGone.x), smoothstep(0.0, 1.0, uHere.x));
    vec3 sunk = nichesAt(p, 0.0) * step(vec3(0.01), far);
    float within = most(sunk);
    if (within > 0.02) {
      vec3 which = vec3(equal(sunk, vec3(within)));
      float depth = NICHE * most(which * far);
      if (depth > 0.3) c = mix(c, inNiche(p, which, depth, px), smoothstep(0.5 - 0.6 * px, 0.5 + 0.6 * px, within));
    }
  }
  if (clear > 0.0) {
    vec2 dir = (p - uEye) / VIEWER * uThick;
    float reach = max(length(dir), 1.0);
    float around = most(hole(p + dir * 0.5, log2(reach) + 1.0)) / m;
    vec3 seen = vec3(0.0);
    if (around < 0.99) {
      for (int k = 0; k < 4; k++) {
        vec2 o = vec2(k == 0 ? -0.125 : k == 1 ? 0.375 : k == 2 ? 0.125 : -0.375,
                      k == 0 ? -0.375 : k == 1 ? -0.125 : k == 2 ? 0.375 : 0.125) * px;
        vec2 q = p + o;
        if (open(q) / m < 0.5) q = p + way * px;
        seen += 0.25 * min(through(q, m, px), vec3(24.0));
      }
    } else seen = through(p, m, px);
    // An opening that is still fading up is part wall.
    c = mix(c, seen, clear * smoothstep(0.0, 1.0, m));
  }
  color = vec4(c, 1.0);
}`;
