// Carved stone: a wall of pale marble in the sun. The answer is cut into it and lined with gold leaf,
// and with each answer the day moves on a little.
import type { Look } from '../shared/scene';

export const look: Look = {
  font: 'Cinzel, Dot',
  largest: [230, 96],
  align: 'left',
  drawsDigits: true,
  shader: `
void main() {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * size;
  float S = size.x > 960.0 ? 1.0 : 1.7;
  vec2 q = p * 0.0016 * S;
  // Marble: soft clouds, and veins where two of them meet.
  vec2 bend = vec2(fbm(q * 1.5 + 3.0), fbm(q * 1.5 + 11.0)) - 0.5;
  float cloud = fbm(q * vec2(0.9, 1.5) + bend * 1.6);
  vec3 stone = mix(vec3(0.845, 0.852, 0.846), vec3(0.930, 0.930, 0.918), smoothstep(0.25, 0.7, cloud));
  // The veins all run the same way, as they do in a real block, and fade in and out.
  mat2 lean = mat2(0.82, 0.57, -0.57, 0.82);
  vec2 g = lean * q;
  float a = g.y * 1.15 + (fbm(g * vec2(0.8, 1.3) + 5.0) - 0.5) * 2.3 + (fbm(g * 4.0) - 0.5) * 0.34;
  float vein = abs(fract(a) - 0.5);
  float strong = smoothstep(0.35, 0.68, fbm(g * vec2(0.9, 1.8) + 31.0));
  stone = mix(stone, vec3(0.70, 0.715, 0.715), exp(-vein * 11.0) * 0.55 * strong);
  stone = mix(stone, vec3(0.47, 0.49, 0.49), exp(-vein * 85.0) * 0.55 * strong);
  float b = g.y * 2.7 - g.x * 0.8 + (fbm(g * 1.7 + 17.0) - 0.5) * 3.0;
  float small = abs(fract(b) - 0.5);
  stone = mix(stone, vec3(0.66, 0.60, 0.49), exp(-small * 60.0) * 0.40 * smoothstep(0.46, 0.7, fbm(g * 2.0 + 47.0)));
  stone += (noise(p * 0.9) - 0.5) * 0.010;
  // Sunlight through a tall window with leaves in front of it. It comes from the upper left.
  float day = 0.5 + 0.10 * sin(hand * 0.026) + pointer.x * 0.025;
  if (age < 3.0) day += -0.10 * exp(-age * 2.0);
  vec2 s = p / size;
  float slant = s.x - day + (s.y - 0.4) * 0.42;
  float soft = 0.030 + s.y * 0.030;
  float sun = 0.0;
  for (int i = 0; i < 2; i++) {
    float at = slant + (i == 0 ? 0.20 : -0.17);
    sun += smoothstep(0.165 + soft, 0.165 - soft, abs(at));
  }
  sun *= smoothstep(1.08, 0.80, s.y - s.x * 0.10) ;
  float sway = sin(time * 0.5) * 0.02 + sin(time * 0.83) * 0.012;
  vec2 l = (p / 150.0 + vec2(sway * 6.0, sway * 2.0)) * mat2(0.8, 0.6, -0.6, 0.8);
  float leaves = smoothstep(0.47, 0.67, noise(l * vec2(1.0, 2.4)) * 0.6 + noise(l * vec2(2.3, 4.6) + sway * 9.0) * 0.4);
  sun *= 1.0 - leaves * 0.62 * smoothstep(0.15, 0.95, s.x + (1.0 - s.y) * 0.45);
  vec3 lit = mix(vec3(0.835, 0.858, 0.880), vec3(1.070, 1.045, 0.995), sun);
  vec3 c = stone * lit;
  // The carving. It is there at once, and gets its full depth in a moment.
  float deep = (1.0 - 0.65 * exp(-age * 6.0)) * clamp(letter / 190.0, 0.12, 1.0);
  float body = ink(p, 0.0);
  // The lower right edge catches the light.
  c += vec3(0.16, 0.15, 0.12) * max(ink(p - vec2(1.5, 1.8), 0.8) - body, 0.0) * (0.5 + sun);
  if (body > 0.0) {
    float hole = 0.0;
    for (float i = 1.0; i <= 7.0; i++) hole += 1.0 - ink(p - vec2(0.75, 1.0) * i * deep * 1.25, 0.7);
    hole /= 7.0;
    vec2 e = vec2(2.0, 0.0);
    vec2 tilt = vec2(ink(p + e.xy, 2.2) - ink(p - e.xy, 2.2), ink(p + e.yx, 2.2) - ink(p - e.yx, 2.2));
    float faces = dot(tilt, normalize(vec2(-0.6, -0.8)));
    vec3 leaf = mix(vec3(0.52, 0.335, 0.085), vec3(0.86, 0.610, 0.220), 0.5 - faces * 1.3);
    leaf *= 0.88 + 0.26 * noise(p * vec2(0.16, 0.22) + seed * 40.0);
    float sweep = (p.x - (place.x - place.z)) / (place.z * 2.0) - age * 0.9 + 0.1;
    leaf += vec3(0.75, 0.55, 0.25) * exp(-sweep * sweep * 60.0) * 0.7;
    leaf *= mix(0.86, 1.06, sun);
    leaf = mix(leaf, vec3(0.250, 0.140, 0.045), clamp(hole * 1.1, 0.0, 0.85));
    c = mix(c, leaf, body);
  }
  color = vec4(c + (hash21(p) - 0.5) / 255.0, 1.0);
}`,
};
