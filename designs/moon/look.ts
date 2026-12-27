// Moonlit water: almost no colour, only silver light on a dark sea. Each key is a drop in the water. An
// answer lets the light of the moon run across the sea towards you.
import type { Look } from '../shared/scene';

export const look: Look = {
  font: "'Gilda Display'",
  largest: [190, 92],
  sumWidth: 0.74,
  shader: `
float shore() { return pad.y - pad.w - 26.0; }
vec3 skyAt(vec2 p, float horizon, bool disc) {
  float y = p.y / horizon;
  vec3 c = mix(vec3(0.010, 0.014, 0.022), vec3(0.070, 0.092, 0.120), pow(clamp(y, 0.0, 1.0), 2.2));
  vec2 moon = vec2(size.x * (size.x > 960.0 ? 0.88 : 0.80), horizon * (size.x > 960.0 ? 0.14 : 0.17));
  float R = size.x > 960.0 ? 40.0 : 22.0;
  vec2 d = (p - moon) / R;
  float r = length(d);
  c += vec3(0.60, 0.70, 0.80) * (0.20 * exp(-r * 0.55) + 0.055 * exp(-r * 0.12));
  float cloud = fbm(vec2(p.x * 0.0021 + time * 0.006, p.y * 0.0085));
  float lit = exp(-r * 0.16);
  c += vec3(0.42, 0.49, 0.56) * smoothstep(0.45, 0.80, cloud) * (0.05 + lit * 0.36);
  if (disc && r < 1.03) {
    vec3 n = vec3(d, sqrt(max(1.0 - r * r, 0.0)));
    float seas = fbm(d * 1.25 + 7.3) * 0.75 + fbm(d * 5.0 + 2.0) * 0.2;
    vec3 m = mix(vec3(1.0, 0.985, 0.94), vec3(0.66, 0.68, 0.70), smoothstep(0.40, 0.58, seas));
    m *= 0.62 + 0.38 * n.z;
    c = mix(c, m, smoothstep(1.02, 0.98, r) * (1.0 - smoothstep(0.52, 0.85, cloud) * 0.45));
  }
  vec2 cell = floor(p / 31.0);
  vec2 star = (vec2(hash21(cell), hash21(cell + 71.0)) * 0.8 + 0.1) * 31.0 - mod(p, 31.0);
  c += step(0.80, hash21(cell + 13.0)) * exp(-dot(star, star) * 1.9) * hash21(cell + 31.0) * 0.7 * smoothstep(0.9, 0.2, y) * (1.0 - smoothstep(0.4, 0.6, cloud));
  // Two capes, far away in the haze.
  float land = horizon - 2.0 - max(noise(vec2(p.x * 0.006, 3.0)) * 46.0 - 15.0, 0.0) * smoothstep(0.52, 0.12, p.x / size.x) * smoothstep(horizon * 0.2, horizon, 400.0);
  c = mix(c, vec3(0.026, 0.035, 0.047), smoothstep(-0.8, 0.8, p.y - land));
  return c;
}
void main() {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * size;
  float horizon = shore();
  vec3 c;
  if (p.y < horizon) {
    c = skyAt(p, horizon, true);
    c += vec3(0.55, 0.65, 0.75) * ink(p, 5.0) * 0.16;
  } else {
    float deep = (p.y - horizon) / (size.y - horizon);
    float near = deep + 0.035;
    vec2 w = vec2((p.x - size.x * 0.5) * 0.0045 / near, 1.6 / near);
    float drops = rings(p, 190.0, 0.11);
    // Waves of four sizes. Each size is leaned differently, so that no grid can be seen.
    vec2 left = vec2(w.x + w.y * 1.3, w.y), right = vec2(w.x - w.y * 0.9, w.y + w.x * 0.05);
    vec2 s = vec2(noise(left * vec2(1.6, 7.0) + vec2(time * 0.25, time * 0.8)), noise(right * vec2(3.9, 16.0) + vec2(-time * 0.4, time * 1.3))) - 0.5;
    vec2 fine = vec2(noise(left * vec2(9.0, 34.0) + vec2(time * 0.5, time * 2.0)), noise(right * vec2(23.0, 80.0) + vec2(-time * 0.7, time * 2.6))) - 0.5;
    float lift = s.x * 0.55 + s.y * 0.34 + (fine.x * 0.30 + fine.y * 0.26) * (0.6 + deep * 0.7) + drops * 0.30;
    vec2 q = vec2(p.x + lift * 46.0 * (0.25 + deep), 2.0 * horizon - p.y + lift * 90.0 * (0.12 + deep));
    q.y = clamp(q.y, 0.0, horizon - 3.0);
    c = skyAt(q, horizon, false) * mix(0.62, 0.34, deep);
    c = mix(c, vec3(0.012, 0.018, 0.026), 0.30);
    // The path of the moon: many small mirrors, each lit only when it leans the right way.
    float mx = size.x * (size.x > 960.0 ? 0.88 : 0.80);
    float arrive = clamp(age * 1.5, 0.0, 1.0);
    float flood = has * exp(-age * 0.75) * smoothstep(arrive + 0.10, arrive - 0.12, deep);
    float width = (size.x > 960.0 ? 44.0 : 20.0) + deep * (size.x > 960.0 ? 190.0 : 80.0) + flood * size.x * 0.55;
    float path = exp(-pow((p.x - mx) / width, 2.0));
    float spark = smoothstep(0.17 - path * 0.13, 0.42 + deep * 0.22, lift + fine.y * 0.35);
    c += vec3(0.86, 0.92, 0.97) * spark * path * (1.15 - deep * 0.65) * (1.0 + flood * 0.6);
    c += vec3(0.80, 0.88, 0.95) * max(drops, 0.0) * 0.17;
    // The number, seen once more in the water.
    float seen = ink(q, 2.6 + deep * 2.0);
    c += vec3(0.80, 0.87, 0.93) * seen * (0.50 - deep * 0.28);
    c = mix(c, vec3(0.16, 0.20, 0.245), exp(-(p.y - horizon) * 0.09) * 0.55);
  }
  // Haze on the horizon.
  c += vec3(0.09, 0.115, 0.14) * exp(-abs(p.y - horizon) * 0.045) * (0.5 + 0.5 * noise(vec2(p.x * 0.004 + time * 0.03, 1.0)));
  color = vec4(c + (hash21(p + fract(time)) - 0.5) / 160.0, 1.0);
}`,
};
