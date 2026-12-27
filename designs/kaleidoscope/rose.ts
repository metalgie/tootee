// The kaleidoscope: loose pieces of coloured glass between two mirrors, with light behind them.
//
// Which pieces there are, and where they lie, comes from the text of the sum. So every sum has a rose
// of its own, and the same sum always gives the same one.
import { animate, connect, Program, WHOLE } from '../shared/gl';
import { chance, hash, wantsCalm } from '../shared/fit';

const PIECES = 18;
/** Where a piece lies, how large it is, how it is turned, and what it is. */
type Piece = { x: number; y: number; size: number; turn: number; shape: number; colour: number };
export type Rose = { pieces: Piece[]; mirrors: number; turn: number };

/**
 * 0 ruby, 1 orange, 2 yellow, 3 green, 4 turquoise, 5 blue, 6 violet, 7 pink. The first ones come most
 * often. Each family has something warm in it, because this is a party.
 */
const FAMILIES = [
  [0, 1, 2, 7, 4],
  [4, 5, 7, 2, 4],
  [7, 6, 1, 2, 4],
  [2, 3, 4, 0, 1],
  [5, 4, 2, 7, 6],
  [1, 7, 0, 5, 2],
  [3, 4, 2, 7, 5],
  [6, 7, 4, 1, 2],
];

/** Deals the glass for a sum. */
export function deal(text: string): Rose {
  const chances = chance(hash(text));
  // Colours that look chosen together. All of them at once would look like a mess.
  const family = FAMILIES[Math.floor(chances() * FAMILIES.length)] ?? [];
  const pieces = Array.from({ length: PIECES }, (_, index) => {
    // Large pieces lie at the back and small ones on top, near and far mixed.
    const far = 0.32 + 0.66 * ((((index * 7) % PIECES) + chances()) / PIECES);
    return {
      x: far,
      y: chances(),
      size: (0.2 - (index / PIECES) * 0.1 + chances() * 0.05) * (0.7 + far * 0.7),
      turn: chances() * 6.28,
      shape: Math.floor(chances() * 5),
      colour: family[Math.floor(chances() * family.length)] ?? 0,
    };
  });
  return {
    pieces,
    mirrors: [5, 6, 7, 8, 9][Math.floor(chances() * 5)] ?? 6,
    turn: chances() * 6.28,
  };
}

const GLASS = `in vec2 uv;
out vec4 color;
uniform float mirrors, turn, open;
uniform float where[${PIECES * 4}];
uniform float what[${PIECES * 4}];
const float PI = 3.14159265;
vec3 tint(float i) {
  if (i < 0.5) return vec3(0.86, 0.04, 0.20);
  if (i < 1.5) return vec3(1.00, 0.45, 0.02);
  if (i < 2.5) return vec3(1.00, 0.80, 0.06);
  if (i < 3.5) return vec3(0.02, 0.62, 0.40);
  if (i < 4.5) return vec3(0.00, 0.68, 0.80);
  if (i < 5.5) return vec3(0.08, 0.26, 0.86);
  if (i < 6.5) return vec3(0.47, 0.13, 0.80);
  return vec3(1.00, 0.30, 0.58);
}
// How far a point is from the edge of a piece: below 0 is inside.
float corners(vec2 p, float n, float r) {
  float a = atan(p.x, p.y);
  float part = 2.0 * PI / n;
  return cos(floor(0.5 + a / part) * part - a) * length(p) - r;
}
float shapeOf(vec2 p, float kind, float r) {
  if (kind < 0.5) return corners(p, 3.0, r * 0.62);
  if (kind < 1.5) return length(p) - r * 0.8;
  if (kind < 2.5) { p = abs(p); return length(p + vec2(r * 0.75, 0.0)) - r * 1.35; }
  if (kind < 3.5) return corners(p, 6.0, r * 0.75);
  return corners(p * vec2(0.55, 1.0), 4.0, r * 0.55);
}
void main() {
  vec2 p = uv * 2.0 - 1.0;
  float r = length(p);
  float part = PI / mirrors;
  float a = atan(p.y, p.x) + turn;
  // Two mirrors: what is on one side is seen again on the other, all the way round.
  float m = mod(a, 2.0 * part);
  float bounce = floor(a / (2.0 * part));
  float fold = abs(m - part);
  vec2 q = r * vec2(cos(fold), sin(fold));
  vec3 light = vec3(1.0);
  vec3 shine = vec3(0.0);
  float lead = 0.0;
  // A ring of long petals under everything, so that no rose has an empty place.
  for (int i = 0; i < ${PIECES}; i++) {
    vec4 w = vec4(where[i * 4], where[i * 4 + 1], where[i * 4 + 2], where[i * 4 + 3]);
    vec2 k = vec2(what[i * 4], what[i * 4 + 1]);
    float side = w.y * part;
    vec2 d = q - w.x * vec2(cos(side), sin(side));
    float s = sin(w.w), c = cos(w.w);
    d = mat2(c, -s, s, c) * d;
    float size = w.z * open;
    float e = shapeOf(d, k.x, size);
    float soft = max(fwidth(e), 0.0008);
    float inside = 1.0 - smoothstep(-soft, soft, e);
    if (inside <= 0.0) continue;
    // Thicker glass in the middle takes more colour out of the light.
    float deep = clamp(-e / max(size, 0.01) * 2.2, 0.0, 1.0);
    vec3 glass = mix(tint(k.y), sqrt(tint(k.y)), 0.42 - deep * 0.34);
    // Mostly the colour of the piece on top. Real glass on glass soon gets dark, and that looks sad.
    vec3 through = glass * (0.72 + 0.28 * light) + light * 0.05;
    light = mix(light, through, inside);
    // The cut edge: bright where it faces the light, dark on the other side.
    float cut = smoothstep(-0.020 * open - soft, -0.004, e) * inside;
    vec2 way = vec2(shapeOf(d + vec2(0.003, 0.0), k.x, size), shapeOf(d + vec2(0.0, 0.003), k.x, size)) - e;
    way = normalize(way + 1e-6);
    float faces = dot(way, normalize(vec2(-0.5, 0.85)));
    // A piece on top hides the glints of what is under it.
    shine *= 1.0 - inside * 0.88;
    shine += cut * (max(faces, 0.0) * 0.55);
    light *= 1.0 - cut * max(-faces, 0.0) * 0.42;
    // Facets, as if the piece was polished flat on several sides.
    float facet = sin(atan(d.y, d.x) * 3.0 + w.w * 2.0);
    light *= 1.0 + inside * facet * 0.13;
  }
  // The mirrors take a little light, so every second picture is a bit darker.
  light *= 0.965 + 0.035 * step(part, m);
  float seam = min(fold, part - fold) * r;
  light *= 1.0 - 0.10 * (1.0 - smoothstep(0.0, 0.006, seam));
  shine *= 0.9 + 0.2 * sin(bounce * 2.4 + turn * 3.0);
  vec3 c = light + shine;
  c *= 1.0 - 0.28 * smoothstep(0.86, 1.0, r);
  float solid = 1.0 - smoothstep(0.995, 1.0, r);
  color = vec4(mix(vec3(1.0), c, solid), 1.0);
}`;

const TABLE = `in vec2 uv;
out vec4 color;
uniform sampler2D rose;
uniform vec2 size, middle;
uniform float radius, glow, sharp;
// Reads the rose without its details, the way light spreads out on a table.
vec3 spill(vec2 p, float blur) {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 9; i++) {
    float a = float(i) * 2.4, r = sqrt(float(i) / 9.0) * 0.07;
    c += textureLod(rose, p + r * vec2(cos(a), sin(a)), blur).rgb;
  }
  return c / 9.0;
}
void main() {
  vec2 p = vec2(uv.x * size.x, (1.0 - uv.y) * size.y) - middle;
  p.y = -p.y;
  float r = length(p) / radius;
  // Outside, its light falls on a white table and is seen again, larger and softer.
  vec3 paper = vec3(0.975, 0.972, 0.985);
  vec2 q = p / radius;
  vec3 fallen = spill(q * 0.235 / max(glow, 0.2) + 0.5, 5.2);
  float reach = exp(-max(r - 1.0, 0.0) * 1.15);
  vec3 c = mix(paper, paper * mix(vec3(1.0), pow(fallen, vec3(1.5)) * 1.35, 0.7), reach);
  c = mix(c, paper, 0.12);
  c *= 1.0 - 0.34 * exp(-max(length(p + vec2(0.0, radius * 0.035)) / radius - 1.03, 0.0) * 24.0);
  float px = 1.0 / (radius * sharp);
  // The brass ring that holds the glass.
  float ring = smoothstep(1.045 + px, 1.045 - px, r);
  float angle = atan(p.y, p.x);
  float metal = 0.5 + 0.5 * cos(angle * 2.0 - 2.1) * 0.8 + 0.12 * cos(angle * 5.0 + 0.7);
  float round_ = 1.0 - pow(abs((r - 1.022) / 0.026), 2.0) * 0.5;
  vec3 brass = mix(vec3(0.42, 0.24, 0.06), vec3(1.0, 0.87, 0.52), clamp(metal, 0.0, 1.0)) * round_;
  c = mix(c, brass, ring);
  vec3 inside = textureLod(rose, q * 0.5 + 0.5, 0.0).rgb;
  c = mix(c, inside, smoothstep(1.0 + px, 1.0 - px, r));
  color = vec4(min(c, 1.0), 1.0);
}`;

const WIDE = 1024;
const SMALL = 112;

export function turnTable(canvas: HTMLCanvasElement, disc: HTMLElement) {
  const context = connect(canvas);
  if (!context) return undefined;
  const gl = context;
  const glass = new Program(gl, WHOLE, GLASS);
  const table = new Program(gl, WHOLE, TABLE);
  gl.bindVertexArray(gl.createVertexArray());

  const sheet = (wide: number, levels: number) => {
    const texture = gl.createTexture();
    const frame = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, wide, wide);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, frame };
  };
  const large = sheet(WIDE, 9);
  const small = sheet(SMALL, 1);

  let from = deal('');
  let to = from;
  let began = -10;
  /** How long the glass takes to come to rest: short for a key, longer for an answer. */
  let long = 0.01;
  let isGrand = false;
  let size = [1, 1];
  let middle = [0, 0];
  let radius = 1;
  const seconds = () => performance.now() / 1000;
  const where = new Float32Array(PIECES * 4);
  const what = new Float32Array(PIECES * 4);

  /** The glass on its way: each piece tumbles to its new place, one a little after the other. */
  function state(now: number) {
    const time = Math.min(Math.max((now - began) / long, 0), 1);
    const pieces = to.pieces.map((next, index) => {
      const old = from.pieces[index] ?? next;
      const own = Math.min(Math.max(time * 1.45 - (index / PIECES) * 0.45, 0), 1);
      // It swings a little past its place and comes back.
      const at = 1 - Math.pow(1 - own, 3) * Math.cos(own * 5);
      const mix = (a: number, b: number) => a + (b - a) * at;
      return {
        x: mix(old.x, next.x),
        y: mix(old.y, next.y),
        size: mix(old.size, next.size),
        turn: mix(old.turn, next.turn + (isGrand ? 6.28 : 0)),
        shape: own > 0.35 ? next.shape : old.shape,
        colour: own > 0.35 ? next.colour : old.colour,
      };
    });
    const eased = 1 - Math.pow(1 - time, 4);
    return {
      pieces,
      mirrors: time > 0.12 ? to.mirrors : from.mirrors,
      turn: from.turn + (to.turn - from.turn) * eased,
      open: isGrand ? 1 - 0.55 * Math.exp(-time * 9) * Math.cos(time * 9) : 1,
      glow: isGrand ? 1 + 0.5 * Math.sin(Math.min(time * 1.3, 1) * Math.PI) * (1 - time) : 1,
      isDone: time >= 1,
    };
  }

  function paint(rose: Rose, open: number, place: typeof large, wide: number) {
    rose.pieces.forEach((piece, index) => {
      where.set([piece.x, piece.y, piece.size, piece.turn], index * 4);
      what.set([piece.shape, piece.colour, 0, 0], index * 4);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, place.frame);
    gl.viewport(0, 0, wide, wide);
    glass.use({ mirrors: rose.mirrors, turn: rose.turn, open, where, what });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function draw(_: number, _step: number, quality: number) {
    const rose = state(seconds());
    const sharp = Math.min(devicePixelRatio, 2) * Math.max(quality, 0.5);
    const [w, h] = [Math.round((size[0] ?? 1) * sharp), Math.round((size[1] ?? 1) * sharp)];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    paint(rose, rose.open, large, WIDE);
    gl.bindTexture(gl.TEXTURE_2D, large.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    table.use({ size, middle, radius, glow: rose.glow, sharp }).picture('rose', large.texture, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // A real kaleidoscope is still until someone turns it. So is this one, and then it costs nothing.
    return !rose.isDone;
  }

  const motion = animate(draw);

  function measure() {
    const origin = canvas.getBoundingClientRect();
    const box = disc.getBoundingClientRect();
    size = [origin.width, origin.height];
    middle = [box.x - origin.x + box.width / 2, box.y - origin.y + box.height / 2];
    radius = box.width / 2 / 1.045;
    motion.wake();
  }

  function turnTo(text: string, kind: 'key' | 'answer' | 'still') {
    const now = seconds();
    const { isDone, ...current } = state(now);
    from = isDone ? to : current;
    isGrand = kind === 'answer';
    const next = deal(text);
    if (kind === 'key') {
      // A key only moves some of the glass, so that the picture grows with the sum.
      const chances = chance(hash(text));
      const start = Math.floor(chances() * PIECES);
      const pieces = [...from.pieces];
      for (let step = 0; step < 6; step++) {
        const index = (start + step * 3) % PIECES;
        const piece = next.pieces[index];
        if (piece) pieces[index] = piece;
      }
      to = { pieces, mirrors: from.mirrors, turn: from.turn + 0.16 };
    } else {
      const whole = Math.ceil((from.turn - next.turn) / 6.28) * 6.28;
      to = { ...next, turn: kind === 'still' ? next.turn : next.turn + whole + 1.6 };
      // The rest of the text decides the angle, and that must be the same each time.
      if (kind === 'answer') to = { ...to, turn: next.turn + whole + 6.28 };
    }
    began = wantsCalm.matches || kind === 'still' ? -10 : now;
    long = kind === 'key' ? 0.5 : 1.9;
    motion.wake();
  }

  /** Draws the rose of a sum on a small picture, for the history. */
  function portrait(text: string, onto: HTMLCanvasElement) {
    const pen = onto.getContext('2d');
    if (!pen) return;
    paint(deal(text), 1, small, SMALL);
    const pixels = new Uint8ClampedArray(SMALL * SMALL * 4);
    gl.readPixels(0, 0, SMALL, SMALL, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    onto.width = SMALL;
    onto.height = SMALL;
    pen.putImageData(new ImageData(pixels, SMALL, SMALL), 0, 0);
  }

  measure();
  return { turnTo, measure, portrait, stop: motion.stop };
}
