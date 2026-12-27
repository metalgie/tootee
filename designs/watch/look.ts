// The watch: an engraved midnight-blue dial, a polished case and gold numerals. Each key moves the hand
// one step. An answer sends it once around.
import type { Look } from '../shared/scene';

export const look: Look = {
  font: 'Jost',
  largest: [132, 72],
  sumWidth: 0.76,
  drawsDigits: true,
  rests: true,
  shader: `
uniform float unused;
vec3 gold(vec3 n) {
  vec3 r = reflect(vec3(0, 0, -1), n);
  float up = r.y * 0.5 + r.x * 0.25 + pointer.x * 0.25;
  vec3 c = mix(vec3(0.30, 0.17, 0.07), vec3(0.93, 0.72, 0.42), smoothstep(-0.7, 0.35, up));
  c = mix(c, vec3(1.0, 0.95, 0.82), smoothstep(0.30, 0.75, up));
  return c;
}
void main() {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * size;
  // The dial is around the answer.
  vec2 middle = place.xy + vec2(0.0, size.x > 960.0 ? 0.0 : -10.0);
  float R = size.x > 960.0 ? min(size.y * 0.445, 372.0) : min(size.x * 0.455, 172.0);
  vec2 q = (p - middle) / R;
  q.y = -q.y;
  float r = length(q), a = atan(q.x, q.y);
  float px = 1.5 / R;
  float light = 0.85 + pointer.x * 0.7;
  // Black leather-like ground with a soft pool of light.
  vec3 c = vec3(0.026, 0.028, 0.034) + vec3(0.050, 0.054, 0.066) * exp(-dot(q - vec2(-0.5, 0.7), q - vec2(-0.5, 0.7)) * 0.35);
  c += (noise(p * 0.7) - 0.5) * 0.006;
  c *= 1.0 - 0.75 * exp(-max(length(q - vec2(0.03, -0.05)) - 1.07, 0.0) * 9.0);
  // The case: two polished rings and a brushed one between them.
  if (r < 1.075) {
    float t = (r - 1.0) / 0.075;
    float slope = t < 0.25 ? 1.0 - t * 4.0 : t > 0.7 ? -(t - 0.7) * 3.3 : 0.0;
    float shine = 0.5 + 0.5 * cos(a * 2.0 - light * 2.0 + slope * 2.2);
    vec3 steel = mix(vec3(0.10, 0.11, 0.13), vec3(0.86, 0.88, 0.92), pow(shine, 2.2));
    steel *= 0.86 + 0.14 * noise(vec2(a * 260.0, 2.0));
    c = mix(c, steel, smoothstep(1.075, 1.075 - px, r));
  }
  if (r < 1.0) {
    // Lacquer: light lies on it as two soft beams that turn with the mouse.
    float beam = pow(abs(cos(a - light)), 7.0);
    vec3 blue = mix(vec3(0.012, 0.026, 0.062), vec3(0.050, 0.110, 0.225), beam * smoothstep(0.0, 0.7, r));
    blue += vec3(0.010, 0.022, 0.045) * (1.0 - r);
    // The engraving: waves cut by a machine that turns the dial a little after each round.
    if (r > 0.70 && r < 0.875) {
      float cut = sin((r + 0.0085 * cos(a * 36.0)) * 440.0) + sin((r - 0.0085 * cos(a * 36.0)) * 440.0);
      float side = cos(a - light - cut * 0.55);
      blue = mix(vec3(0.010, 0.024, 0.060), vec3(0.20, 0.33, 0.56), pow(abs(side), 5.0) * (0.45 + 0.28 * cut));
    }
    for (int i = 0; i < 2; i++) {
      float line = abs(r - (i == 0 ? 0.70 : 0.875));
      blue = mix(blue, gold(vec3(sin(a) * 0.5, cos(a) * 0.5, 1.0)), smoothstep(0.0035 + px, 0.0035, line));
    }
    // Sixty fine marks, and twelve that are applied in gold.
    float step_ = 6.2831853 / 60.0;
    float n = floor(a / step_ + 0.5);
    float off = (a - n * step_) * r;
    bool hour = mod(n + 60.0, 5.0) < 0.5;
    float wide = hour ? 0.0085 : 0.0022;
    float inner = hour ? 0.900 : 0.935;
    float mark = smoothstep(wide + px, wide, abs(off)) * smoothstep(inner - px, inner, r) * smoothstep(0.970 + px, 0.970, r);
    vec3 metal = hour ? gold(normalize(vec3(sign(off) * 0.65 * cos(a), -sign(off) * 0.65 * sin(a), 1.0))) : vec3(0.62, 0.66, 0.74);
    blue = mix(blue, metal, mark);
    // The hand: only its tip, on the ring of the marks, so that it never crosses the number.
    float h = hand * step_;
    float turn = mod(a - h + 3.14159265, 6.2831853) - 3.14159265;
    float shade = smoothstep(0.022, 0.0, abs(turn * r + 0.006)) * smoothstep(0.72, 0.74, r) * smoothstep(0.98, 0.96, r);
    blue *= 1.0 - shade * 0.5;
    float thin = 0.0085 * (1.0 - smoothstep(0.72, 0.965, r) * 0.75);
    float needle = smoothstep(thin + px, thin, abs(turn * r)) * smoothstep(0.715, 0.72, r) * smoothstep(0.966, 0.962, r);
    // While it runs, it leaves a trace of light.
    float run = exp(-age * 2.2) * smoothstep(1.5, 0.0, mod(h - a, 6.2831853)) * smoothstep(0.70, 0.71, r) * smoothstep(0.875, 0.87, r);
    blue += vec3(0.95, 0.66, 0.34) * run * 0.45;
    blue = mix(blue, gold(normalize(vec3(sign(turn) * 0.5 * cos(a), -sign(turn) * 0.5 * sin(a), 1.0))) * 1.08, needle);
    c = mix(c, blue, smoothstep(1.0, 1.0 - px, r));
    c *= 1.0 - 0.55 * smoothstep(0.965, 1.0, r);
  }
  // The number stands a little above the dial, so it has a shadow and a polished edge.
  float shadow = ink(p - vec2(3.0, 5.0), 2.5);
  c *= 1.0 - shadow * 0.7;
  float body = ink(p, 0.0);
  if (body > 0.0) {
    vec2 e = vec2(1.2, 0.0);
    vec2 tilt = vec2(ink(p - e.xy, 1.3) - ink(p + e.xy, 1.3), ink(p + e.yx, 1.3) - ink(p - e.yx, 1.3));
    vec3 g = gold(normalize(vec3(-tilt * 1.5, 1.0)));
    g = mix(g, vec3(0.96, 0.80, 0.55), 0.45);
    float sweep = (p.x - place.x) / place.z - (age * 2.4 - 1.3) + (p.y - place.y) / place.z * 0.5;
    g += vec3(1.0, 0.93, 0.78) * exp(-sweep * sweep * 40.0) * 0.8;
    c = mix(c, g, body);
  }
  color = vec4(c + (hash21(p) - 0.5) / 255.0, 1.0);
}`.replace('uniform float unused;\n', ''),
};
