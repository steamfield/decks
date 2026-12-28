/**
 * The sky, worked out from its air. Two small tables are drawn once for each planet: how much light gets
 * through, and how much is scattered more than once (after Hillaire, 2020). Then every pixel follows one
 * line of sight through the air and adds up the light scattered towards the camera.
 */

const AIR = `#version 300 es
precision highp float;
in vec2 at;
out vec4 color;
uniform float ground, top, gasHeight, dustHeight;
uniform vec3 gas, dust, dustSwallows, dustForward, ozone, soil;
const float PI = 3.14159265;

/** How far along a ray leaves a ball around the planet's middle. The ray starts inside, at radius r. */
float leaves(float r, float mu, float ball) {
  return -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + ball * ball));
}

vec3 swallowed(float h) {
  float layer = max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  return gas * exp(-h / gasHeight) + (dust + dustSwallows) * exp(-h / dustHeight) + ozone * layer;
}
`;

const TABLES = `
uniform sampler2D through;

/** The share of light that gets from radius r to space along mu, if no ground is in the way. */
vec3 reaches(float r, float mu) {
  float H = sqrt(top * top - ground * ground);
  float rho = sqrt(max(0.0, r * r - ground * ground));
  float low = top - r;
  float u = (leaves(r, mu, top) - low) / (rho + H - low);
  return texture(through, vec2(clamp(u, 0.0, 1.0), rho / H)).rgb;
}

/** Sunlight at radius r. The sun is half a degree wide, so it sets over a little while. */
vec3 sunlight(float r, float mu) {
  float horizon = -sqrt(max(0.0, 1.0 - (ground / r) * (ground / r)));
  return reaches(r, max(mu, horizon)) * smoothstep(-0.005, 0.005, mu - horizon);
}
`;

export const THROUGH = `${AIR}
void main() {
  float H = sqrt(top * top - ground * ground);
  float rho = H * at.y;
  float r = sqrt(rho * rho + ground * ground);
  float far = mix(top - r, rho + H, at.x);
  float mu = far == 0.0 ? 1.0 : clamp((H * H - rho * rho - far * far) / (2.0 * r * far), -1.0, 1.0);
  vec3 depth = vec3(0.0);
  for (int i = 0; i < 40; i++) {
    float t = (float(i) + 0.5) / 40.0 * far;
    depth += swallowed(sqrt(r * r + 2.0 * r * mu * t + t * t) - ground) * far / 40.0;
  }
  color = vec4(exp(-depth), 1.0);
}`;

export const AGAIN = `${AIR}${TABLES}
void main() {
  float sun = at.x * 2.0 - 1.0;
  vec3 toSun = vec3(sqrt(max(0.0, 1.0 - sun * sun)), sun, 0.0);
  float r0 = ground + 0.01 + at.y * (top - ground - 0.02);
  vec3 once = vec3(0.0), share = vec3(0.0);
  for (int i = 0; i < 64; i++) {
    float y = (float(i) + 0.5) / 32.0 - 1.0, turn = float(i) * 2.39996;
    vec3 way = vec3(cos(turn) * sqrt(1.0 - y * y), y, sin(turn) * sqrt(1.0 - y * y));
    float dip = r0 * r0 * (y * y - 1.0) + ground * ground;
    bool lands = y < 0.0 && dip > 0.0;
    float far = lands ? -r0 * y - sqrt(dip) : leaves(r0, y, top);
    vec3 left = vec3(1.0);
    for (int k = 0; k < 20; k++) {
      vec3 p = vec3(0.0, r0, 0.0) + way * (float(k) + 0.5) / 20.0 * far;
      float r = length(p), h = r - ground, dt = far / 20.0;
      vec3 scatters = gas * exp(-h / gasHeight) + dust * exp(-h / dustHeight);
      vec3 step = exp(-swallowed(h) * dt);
      vec3 here = left * scatters * (1.0 - step) / max(swallowed(h), vec3(1e-7));
      once += here * sunlight(r, dot(p, toSun) / r) / (4.0 * PI);
      share += here;
      left *= step;
    }
    if (lands) {
      vec3 up = normalize(vec3(0.0, r0, 0.0) + way * far);
      once += left * sunlight(ground, dot(up, toSun)) * max(0.0, dot(up, toSun)) * soil / PI;
    }
  }
  color = vec4(once / 64.0 / (1.0 - share / 64.0), 1.0);
}`;

export const SKY = `${AIR}${TABLES}
uniform sampler2D again;
uniform vec2 size;
uniform vec3 sun;
uniform float height, up, field, exposure, air, apart, dark, time, onMars;
const float SUN_WIDE = 0.0047;

vec3 dustPhase(float c) {
  vec3 g = dustForward;
  vec3 onwards = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, vec3(1.5));
  return onwards * (1.0 + c * c) * 3.0 / (8.0 * PI) / (2.0 + g * g);
}

float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u);
  return float((q.x ^ q.y) * 1597334673u) / 4294967295.0;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float rough(vec2 p, int octaves) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < octaves; i++) { sum += size * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; size *= 0.5; }
  return sum;
}

/** Light scattered towards the camera along a stretch of air, and in \`left\` what gets through it. */
vec3 glow(float h0, vec3 way, float far, int steps, out vec3 left) {
  float r0 = ground + h0, c = dot(way, sun);
  vec3 bent = dustPhase(c), sum = vec3(0.0);
  float even = 3.0 / (16.0 * PI) * (1.0 + c * c);
  left = vec3(1.0);
  float before = 0.0;
  for (int i = 1; i <= steps; i++) {
    float share = float(i) / float(steps);
    float after = far * share * share, t = mix(before, after, 0.5), dt = after - before;
    before = after;
    // Written so that heights of a few metres survive being added to a planet's radius.
    float grown = h0 * (2.0 * ground + h0) + 2.0 * r0 * t * way.y + t * t;
    float h = max(0.0, grown / (sqrt(ground * ground + grown) + ground)), r = ground + h;
    if (h > top - ground) continue;
    float mu = (r0 * sun.y + t * c) / r;
    vec3 thin = gas * exp(-h / gasHeight) * air, thick = dust * exp(-h / dustHeight) * air;
    vec3 stops = max(swallowed(h) * air, vec3(1e-9)), step = exp(-stops * dt);
    vec3 lit = pow(sunlight(r, mu), vec3(air)) * (thin * even + thick * bent);
    lit += texture(again, vec2(mu * 0.5 + 0.5, h / (top - ground))).rgb * air * (thin + thick);
    sum += left * lit * (1.0 - step) / stops;
    left *= step;
  }
  return sum;
}

/** The sky in one direction from near the ground, without the sun itself. */
vec3 skyFrom(float h, vec3 way, int steps) {
  vec3 left;
  return glow(h, way, leaves(ground + h, way.y, top), steps, left);
}

vec3 daylight(vec3 normal, float r) {
  vec3 direct = pow(sunlight(r, sun.y), vec3(air)) * max(0.0, dot(normal, sun));
  return direct + texture(again, vec2(sun.y * 0.5 + 0.5, 0.0)).rgb * air * PI * (0.6 + 0.4 * normal.y) * 3.0;
}

/** How high the hills stand in a direction, in kilometres, for one of three rows of them. */
float hills(float turn, int row) {
  float s = float(row);
  float shape = rough(vec2(turn * (5.0 + 2.0 * s) + 11.0 * s, 3.0 * s), 6);
  float where = smoothstep(0.3, 0.62, noise(vec2(turn * 1.7 + 4.0 * s, 9.0 + s)));
  return mix(0.95, 1.5, onMars) * (0.5 + 0.35 * s) * shape * mix(where, 1.0, onMars * 0.8);
}

vec3 sea(vec3 way, float far, vec3 sunHere) {
  vec2 spot = (way * far).xz * 1000.0;
  float print = far * 1000.0 * field / size.y / max(0.02, -way.y);
  vec2 slope = vec2(0.0);
  float left = 0.012;
  for (int i = 0; i < 6; i++) {
    float wave = 26.0 * pow(0.55, float(i));
    float seen = smoothstep(0.7, 0.15, print / wave);
    float turn = float(i) * 1.9 + 0.4;
    vec2 along = vec2(cos(turn), sin(turn));
    vec2 p = spot / wave + along * time * sqrt(9.8 / wave) * 0.16;
    float e = 0.05;
    vec2 tilt = vec2(noise(p + vec2(e, 0)) - noise(p - vec2(e, 0)), noise(p + vec2(0, e)) - noise(p - vec2(0, e))) / (2.0 * e);
    slope += tilt * 0.055 * seen;
    left += 0.004 * (1.0 - seen);
  }
  vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 away = reflect(way, normal);
  // Waves too small to see still tip the mirror up at a low angle.
  away.y = abs(away.y) + sqrt(left) * 0.45;
  away = normalize(away);
  float mirror = 0.02 + 0.98 * pow(1.0 - clamp(dot(normal, -way), 0.0, 1.0), 5.0) * 0.75;
  vec3 half_ = normalize(sun - way);
  vec2 tip = half_.xz / max(0.05, half_.y) + slope;
  float glint = exp(-dot(tip, tip) / (2.0 * left)) / (2.0 * PI * left) / (4.0 * pow(max(0.2, half_.y), 4.0)) / max(0.08, -way.y);
  vec3 deep = vec3(0.001, 0.0045, 0.0085) * daylight(vec3(0, 1, 0), ground) * max(0.0, 1.0 + 9.0 * dot(slope, sun.xz));
  float blocked = smoothstep(-0.01, 0.01, sun.y);
  return deep + mirror * skyFrom(0.01, away, 10) + mirror * sunHere * glint * blocked * mix(0.1, 0.3, smoothstep(0.3, 0.0, sun.y));
}

vec3 sand(vec3 way, float far) {
  vec2 spot = (way * far).xz * 1000.0;
  float print = far * 1000.0 * field / size.y / max(0.02, -way.y);
  float grain = rough(spot * vec2(0.09, 0.16), 5) * smoothstep(9.0, 2.0, print);
  vec3 normal = normalize(vec3((grain - 0.45) * 0.9, 1.0, (rough(spot.yx * 0.12, 4) - 0.45) * 0.7));
  return soil * (0.75 + 0.5 * grain) * daylight(normal, ground) / PI;
}

void main() {
  vec2 p = (at * 2.0 - 1.0) * vec2(size.x / size.y, 1.0) * tan(field / 2.0);
  vec3 way = normalize(vec3(p.x, p.y * cos(up) + sin(up), p.y * -sin(up) + cos(up)).xyz * vec3(1, 1, -1));
  float r0 = ground + height;
  float b = r0 * way.y, q = b * b - height * (2.0 * ground + height);
  bool lands = way.y < 0.0 && q > 0.0;
  float far = lands ? -b - sqrt(q) : leaves(r0, way.y, top);
  bool above = height > top - ground;
  if (above && !lands) {
    // From space the air is a ring, and a ray may miss it.
    float ring = b * b - (r0 - top) * (r0 + top);
    far = ring < 0.0 || way.y > 0.0 ? 0.0 : -b + sqrt(ring);
  }

  int row = -1;
  float turn = atan(way.x, -way.z), rise = way.y / length(way.xz);
  if (height < 1.0)
    for (int i = 0; i < 3 && row < 0; i++) {
      float away = 11.0 + 13.0 * float(i);
      float peak = (hills(turn, i) - height - away * away / (2.0 * ground)) / away;
      if (rise < peak && (!lands || far > away)) { row = i; far = away; }
    }

  vec3 left, seen;
  if (above && far > 0.0) {
    // Start the walk where the air begins.
    float ring = b * b - (r0 - top) * (r0 + top);
    float enters = max(0.0, -b - sqrt(max(0.0, ring)));
    vec3 from = vec3(0, r0, 0) + way * enters;
    float r = length(from);
    vec3 zenith = from / r;
    vec3 side = normalize(cross(zenith, vec3(1, 0, 0)));
    vec3 other = cross(side, zenith);
    vec3 keep = sun;
    seen = vec3(0.0); left = vec3(1.0);
    float c = dot(way, keep), stretch = far - enters;
    vec3 bent = dustPhase(c);
    float even = 3.0 / (16.0 * PI) * (1.0 + c * c);
    for (int i = 0; i < 48; i++) {
      float dt = stretch / 48.0;
      vec3 spot = from + way * (float(i) + 0.5) * dt;
      float rr = length(spot), h = max(0.0, rr - ground), mu = dot(spot, keep) / rr;
      vec3 thin = gas * exp(-h / gasHeight), thick = dust * exp(-h / dustHeight);
      vec3 stops = max(swallowed(h), vec3(1e-9)), step = exp(-stops * dt);
      vec3 lit = sunlight(rr, mu) * (thin * even + thick * bent) + texture(again, vec2(mu * 0.5 + 0.5, h / (top - ground))).rgb * (thin + thick);
      seen += left * lit * (1.0 - step) / stops;
      left *= step;
    }
  } else if (above) { seen = vec3(0.0); left = vec3(1.0); }
  else seen = glow(height, way, far, 28, left);

  vec3 sunHere = pow(sunlight(r0, sun.y), vec3(air));
  vec3 behind = vec3(0.0);
  if (row >= 0) {
    float tone = rough(vec2(turn * 60.0, rise * 400.0) * (1.0 + float(row)), 5);
    vec3 normal = normalize(vec3(tone - 0.5, 0.75, 0.35 + tone * 0.6));
    vec3 rock = mix(vec3(0.05, 0.065, 0.045), soil, onMars);
    behind = rock * (0.6 + 0.8 * tone) * daylight(normal, ground) / PI;
  } else if (lands && !above) behind = onMars > 0.5 ? sand(way, far) : sea(way, far, sunHere);
  else if (lands) {
    vec3 spot = normalize(vec3(0, r0, 0) + way * far);
    float clouds = smoothstep(0.48, 0.72, rough(spot.xz * vec2(26.0, 60.0) + 7.0, 7));
    behind = mix(vec3(0.01, 0.025, 0.05), vec3(0.6), clouds) * sunlight(ground, dot(spot, sun)) * max(0.0, dot(spot, sun)) / PI;
  } else {
    float off = acos(clamp(dot(way, sun), -1.0, 1.0));
    float edge = clamp(off / SUN_WIDE, 0.0, 1.0);
    float disc = smoothstep(1.06, 0.94, off / SUN_WIDE) * (0.4 + 0.6 * sqrt(1.0 - edge * edge));
    behind = vec3(disc * 900.0);
  }
  vec3 light = seen + left * behind;

  // A lens spreads a little of the sun over the picture.
  float off = acos(clamp(dot(way, sun), -1.0, 1.0));
  float spread = 0.00012 / (off * off + 0.00006) + 0.010 * exp(-off * 14.0);
  light += (above ? vec3(0.0) : sunHere * spread * mix(0.2, 0.55, air));

  light *= exposure;
  // Bright light fades to white slowly and keeps its hue on the way.
  float peak = max(light.r, max(light.g, light.b));
  vec3 hue = light / max(peak, 1e-5) * (1.0 - exp(-peak));
  vec3 shown = mix(1.0 - exp(-light), hue, 0.8);
  // Each kind of light alone, in a tint of the same luminance (0.50), so that the three can be compared by brightness.
  int third = int(at.x * 3.0);
  float one = third == 0 ? shown.r : third == 1 ? shown.g : shown.b;
  vec3 tint = third == 0 ? vec3(1.0, 0.37, 0.32) : third == 1 ? vec3(0.26, 0.585, 0.32) : vec3(0.18, 0.55, 1.0);
  shown = mix(shown, one * tint, apart) * (1.0 - dark);
  shown = mix(12.92 * shown, 1.055 * pow(max(shown, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, shown));
  color = vec4(shown + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;
