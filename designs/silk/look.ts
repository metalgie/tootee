// Silk: one large cloth in deep wine red that never quite lies still. Each key touches it, and an answer
// sends one long wave through it.
import type { Look } from '../shared/scene';

export const look: Look = {
  font: "'Julius Sans One', Dot",
  largest: [210, 88],
  align: 'left',
  shader: `
float cloth(vec2 p) {
  float unit = size.x > 960.0 ? 620.0 : 380.0;
  vec2 q = p / unit;
  float t = time * 0.075;
  q += 0.22 * vec2(sin(q.y * 1.9 + t * 1.7), cos(q.x * 1.5 - t * 1.3));
  q += 0.10 * vec2(sin(q.y * 4.1 - t * 2.1 + q.x), cos(q.x * 3.3 + t * 1.9));
  float along = dot(q, vec2(0.80, 0.60));
  float across = dot(q, vec2(-0.60, 0.80));
  // Long folds: round on one side and steep on the other, as real cloth hangs.
  float x = across * 7.0 + sin(along * 2.1 + t * 2.0) * 1.1 + sin(along * 0.9 - t) * 1.6;
  float h = sin(x + 0.55 * sin(x)) * 0.50;
  float y = across * 15.0 - along * 2.6 + sin(along * 3.4 - t * 3.0) * 1.3;
  h += sin(y + 0.5 * sin(y)) * 0.13;
  h += sin(across * 31.0 + along * 5.0 + sin(along * 6.0) * 1.2) * 0.028;
  // The wave of an answer.
  float front = (p.x + p.y * 0.35) / unit - age * 1.9 + 0.35;
  h += has * exp(-front * front * 9.0) * exp(-age * 0.55) * 0.75;
  return h * 150.0 + rings(p, 260.0, 0.045) * 9.0;
}
void main() {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * size;
  vec2 e = vec2(1.6, 0.0);
  float h = cloth(p);
  vec2 slope = vec2(cloth(p + e.xy) - h, cloth(p + e.yx) - h) / 1.6;
  vec3 n = normalize(vec3(-slope, 1.0));
  vec3 l = normalize(vec3(-0.50 + pointer.x * 0.5, -0.62 + pointer.y * 0.4, 0.70));
  float direct = max(dot(n, l), 0.0);
  // Silk shines in long soft bands on the folds that lean towards the light.
  float facing = max(dot(n, normalize(l + vec3(0, 0, 1))), 0.0);
  float satin = pow(facing, 26.0) * 0.55 + pow(facing, 7.0) * 0.20;
  vec3 wine = mix(vec3(0.110, 0.007, 0.026), vec3(0.700, 0.040, 0.100), pow(direct, 1.6));
  wine *= 0.55 + 0.45 * smoothstep(-105.0, 80.0, h);
  vec3 c = wine + vec3(1.0, 0.36, 0.33) * satin * 0.85;
  // Light that shines through from the other side, along the steep edges.
  float back = max(dot(n, normalize(vec3(0.75, 0.55, 0.35))), 0.0);
  c += vec3(0.50, 0.05, 0.12) * pow(back, 4.0) * 0.35;
  c *= 0.985 + 0.03 * sin(dot(p, vec2(-0.60, 0.80)) * 3.4);
  // Darker behind the words, so that they are always easy to read.
  float quiet = smoothstep(0.98, 0.25, length((p - place.xy) / (place.zw * vec2(1.25, 1.9))));
  c *= 1.0 - 0.50 * quiet;
  c += vec3(1.0, 0.62, 0.50) * ink(p, 5.0) * 0.10;
  vec2 v = p / size - 0.5;
  c *= 1.0 - dot(v, v) * 0.75;
  c = c / (1.0 + c * 0.35);
  color = vec4(c + (hash21(p) - 0.5) / 200.0, 1.0);
}`,
};
