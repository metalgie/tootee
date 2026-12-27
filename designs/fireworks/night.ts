// Draws the night: the sky, the lake, and every spark in it.
//
// A spark is worked out by the graphics chip from where and when it was born. So once a firework is
// lit, the computer has nothing left to do for it, and typing never waits for thousands of sparks.
import { animate, connect, NOISE, Program, WHOLE } from '../shared/gl';
import { chance, fit, hash, wantsCalm } from '../shared/fit';

type Colour = [number, number, number];
const GOLD: Colour = [1.0, 0.66, 0.24];
const AMBER: Colour = [1.0, 0.42, 0.1];
const CORAL: Colour = [1.0, 0.26, 0.24];
const ROSE: Colour = [1.0, 0.3, 0.62];
const VIOLET: Colour = [0.62, 0.4, 1.0];
const BLUE: Colour = [0.28, 0.56, 1.0];
const MINT: Colour = [0.28, 0.95, 0.66];
const PEARL: Colour = [1.0, 0.9, 0.76];
const COLOURS = [GOLD, CORAL, MINT, ROSE, BLUE, AMBER, VIOLET];

const MOST = 16000;
/** Numbers for each spark: place, birth, life; speed, drag, weight; colour, kind. */
const EACH = 12;

const SPARK_AT = `
layout(location = 0) in vec4 born;   // x, y, when, how long it lives
layout(location = 1) in vec4 moves;  // speed x, y, how much the air holds it, how heavy it is
layout(location = 2) in vec4 paint;  // colour and kind: 0 plain, 1 glitters, 2 stays where it is
uniform vec2 size;
uniform float time, sharp;
out vec3 tint;
float hash11(float n) { return fract(sin(n * 127.1) * 43758.5453); }
void main() {
  float age = time - born.z;
  float part = age / born.w;
  gl_Position = vec4(9.0, 9.0, 0.0, 1.0);
  gl_PointSize = 1.0;
  tint = vec3(0.0);
  if (part < 0.0 || part > 1.0) return;
  float slowed = (1.0 - exp(-moves.z * age)) / moves.z;
  vec2 p = born.xy + moves.xy * slowed;
  p.y += moves.w * (age - slowed) / moves.z;
  float id = float(gl_VertexID);
  float bright = pow(1.0 - part, 0.8) * smoothstep(0.0, 0.03, part + 0.015);
  float wide = 3.1;
  if (paint.w > 0.5 && paint.w < 1.5) {
    // Glitter: it goes on and off by itself near the end.
    float blink = hash11(id + floor(time * 18.0));
    bright *= mix(1.0, step(0.55, blink) * 2.4, smoothstep(0.25, 0.6, part));
  }
  if (paint.w > 1.5) {
    bright = 0.55 + 0.45 * hash11(id + floor(time * 9.0));
    bright *= smoothstep(1.0, 0.9, part);
    wide = 2.6;
  }
  // White hot at first, and then its own colour.
  tint = mix(paint.rgb, vec3(1.0, 0.95, 0.85), exp(-part * 9.0) * 0.8) * bright;
  gl_Position = vec4(p / size * vec2(2, -2) + vec2(-1, 1), 0, 1);
  gl_PointSize = wide * sharp;
}`;
const SPARK = `in vec3 tint;
out vec4 color;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  color = vec4(tint * smoothstep(1.0, 0.25, d), 1.0);
}`;

const FADE = `in vec2 uv;
out vec4 color;
uniform sampler2D before;
uniform float keep;
void main() { color = vec4(max(texture(before, uv).rgb * keep - 0.0012, 0.0), 1.0); }`;

const NIGHT = `in vec2 uv;
out vec4 color;
uniform sampler2D light;
uniform vec2 size;
uniform float horizon, time;
${NOISE}
vec3 skyAt(vec2 p) {
  float y = p.y / horizon;
  vec3 c = mix(vec3(0.016, 0.028, 0.110), vec3(0.035, 0.085, 0.250), smoothstep(0.0, 0.65, y));
  c = mix(c, vec3(0.115, 0.170, 0.390), smoothstep(0.5, 0.92, y));
  // The last light of the day, low behind the hills.
  c = mix(c, vec3(0.62, 0.30, 0.36), smoothstep(0.78, 1.03, y) * 0.62 * exp(-pow((p.x / size.x - 0.68) * 1.9, 2.0)));
  return c;
}
float hill(float x, float far) {
  return noise(vec2(x * 0.0042 * far, far * 7.0)) * 0.7 + noise(vec2(x * 0.013 * far, far * 3.0)) * 0.3;
}
vec3 landAt(vec2 p, vec3 c, float lit) {
  float back = horizon - 14.0 - hill(p.x, 0.8) * 62.0;
  c = mix(c, vec3(0.050, 0.085, 0.215) + lit * 0.10, smoothstep(-1.0, 1.0, p.y - back));
  float front = horizon - 3.0 - hill(p.x + 900.0, 1.7) * 30.0;
  c = mix(c, vec3(0.018, 0.034, 0.105) + lit * 0.05, smoothstep(-1.0, 1.0, p.y - front));
  // Small windows of the village on the shore.
  vec2 cell = floor(vec2(p.x / 11.0, (horizon - p.y) / 7.0));
  vec2 in_ = fract(vec2(p.x / 11.0, (horizon - p.y) / 7.0));
  float home = step(0.80, hash21(cell + 3.0)) * step(cell.y, 1.0) * step(0.0, cell.y);
  home *= smoothstep(0.42, 0.12, length((in_ - 0.5) * vec2(1.4, 1.0)));
  home *= step(0.42, noise(vec2(p.x * 0.008, 4.0)));
  return c + home * vec3(1.0, 0.62, 0.25) * 0.9;
}
vec3 lightAt(vec2 p, float blur) {
  return textureLod(light, vec2(p.x / size.x, 1.0 - p.y / size.y), blur).rgb;
}
vec3 glowAt(vec2 p) {
  return lightAt(p, 2.0) * 0.55 + lightAt(p, 3.6) * 0.6 + lightAt(p, 5.0) * 0.7 + lightAt(p, 6.6) * 0.9;
}
void main() {
  vec2 p = vec2(uv.x * size.x, (1.0 - uv.y) * size.y);
  vec3 c;
  // How much the whole valley is lit up at this moment.
  float lit = dot(textureLod(light, vec2(0.5, 0.75), 8.0).rgb, vec3(0.6));
  if (p.y < horizon) {
    c = skyAt(p);
    vec2 cell = floor(p / 23.0);
    vec2 star = (vec2(hash21(cell), hash21(cell + 71.0)) * 0.8 + 0.1) * 23.0 - mod(p, 23.0);
    float some = step(0.80, hash21(cell + 13.0)) * smoothstep(0.92, 0.3, p.y / horizon);
    float twinkle = 0.65 + 0.35 * sin(time * (0.6 + hash21(cell + 5.0) * 1.6) + hash21(cell) * 40.0);
    c += some * twinkle * exp(-dot(star, star) * 1.3) * (0.35 + 0.65 * hash21(cell + 31.0));
    // Smoke that hangs in the sky is only seen when something lights it.
    vec3 glow = glowAt(p);
    float smoke = fbm(p * 0.006 + vec2(time * 0.02, 0.0));
    c += glow * (0.45 + smoke * 0.9);
    c = landAt(p, c, lit);
    c += lightAt(p, 0.0) * 1.7;
  } else {
    float deep = (p.y - horizon) / (size.y - horizon);
    float near = 0.10 + deep;
    // Ripples: narrow far away, and wider close by.
    vec2 wave = vec2(p.x * 0.006 / near, 9.0 / near);
    float a = noise(wave * vec2(1.0, 4.0) + vec2(time * 0.35, time * 0.9)) - 0.5;
    float b = noise(wave * vec2(2.7, 9.0) - vec2(time * 0.5, -time * 1.3)) - 0.5;
    vec2 q = vec2(p.x + (a * 34.0 + b * 16.0) * (0.25 + deep), 2.0 * horizon - p.y + a * 46.0 * deep);
    q.y = clamp(q.y, 2.0, horizon - 1.0);
    c = landAt(q, skyAt(q), lit) * 0.72;
    c = mix(c, vec3(0.018, 0.040, 0.125), 0.25 + 0.5 * deep);
    vec3 seen = lightAt(q, 1.4) * 0.8 + lightAt(q, 3.0) * 0.9 + lightAt(q, 4.6) * 0.8 + lightAt(q, 6.4) * 0.8;
    c += seen * (1.5 - deep * 0.5) * (0.75 + 0.9 * (a + b));
    c += smoothstep(0.30, 0.62, a + b) * vec3(0.10, 0.14, 0.26) * (1.0 - deep * 0.6);
    c = mix(c, vec3(0.42, 0.33, 0.45), exp(-(p.y - horizon) * 0.45) * 0.35);
  }
  // Bright light fades to white softly, like on film.
  c = 1.0 - exp(-c * 1.35);
  c += (hash21(p + fract(time)) - 0.5) / 170.0;
  color = vec4(c, 1.0);
}`;

type Parts = {
  canvas: HTMLCanvasElement;
  result: HTMLElement;
  buttons: Record<string, HTMLElement>;
};

/** Points on the outline of each character, with an even space between them. */
function lancesOf(shapes: string, font: string) {
  const wide = 160;
  const letter = 110;
  const pen = Object.assign(document.createElement('canvas'), {
    width: wide,
    height: wide,
  }).getContext('2d', { willReadFrequently: true });
  const all = new Map<string, [number, number][]>();
  if (!pen) return all;
  pen.font = `${letter}px ${font}`;
  pen.textAlign = 'center';
  const zero = pen.measureText('0');
  const rise = (zero.actualBoundingBoxAscent - zero.actualBoundingBoxDescent) / 2;
  for (const shape of shapes) {
    pen.clearRect(0, 0, wide, wide);
    pen.fillText(shape, wide / 2, wide / 2 + rise);
    const { data } = pen.getImageData(0, 0, wide, wide);
    const inked = (x: number, y: number) => (data[(y * wide + x) * 4 + 3] ?? 0) > 127;
    const points: [number, number][] = [];
    for (let y = 1; y < wide - 1; y++) {
      for (let x = 1; x < wide - 1; x++) {
        if (!inked(x, y)) continue;
        if (inked(x - 1, y) && inked(x + 1, y) && inked(x, y - 1) && inked(x, y + 1)) continue;
        if (points.every(([px, py]) => (px - x) ** 2 + (py - y) ** 2 > 42)) points.push([x, y]);
      }
    }
    all.set(
      shape,
      points.map(([x, y]) => [(x - wide / 2) / letter, (y - wide / 2) / letter]),
    );
  }
  return all;
}

export const FONT = "Righteous, 'Segoe UI Black', sans-serif";

export function light({ canvas, result, buttons }: Parts) {
  const context = connect(canvas);
  if (!context?.getExtension('EXT_color_buffer_float')) return undefined;
  const gl = context;
  const sparks = new Program(gl, SPARK_AT, SPARK);
  const fade = new Program(gl, WHOLE, FADE);
  const night = new Program(gl, WHOLE, NIGHT);
  const lances = lancesOf('0123456789−.≈×', FONT);

  const array = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(MOST * EACH).fill(-99), gl.DYNAMIC_DRAW);
  for (let row = 0; row < 3; row++) {
    gl.enableVertexAttribArray(row);
    gl.vertexAttribPointer(row, 4, gl.FLOAT, false, EACH * 4, row * 16);
  }
  const plain = gl.createVertexArray();

  let sheets: { texture: WebGLTexture; frame: WebGLFramebuffer }[] = [];
  let width = 1;
  let height = 1;
  let horizon = 1;
  let place = { x: 0, y: 0, width: 1, height: 1 };
  let places: Record<string, { x: number; y: number }> = {};
  let next = 0;
  const started = performance.now() / 1000;
  const seconds = () => performance.now() / 1000 - started;
  let quietAt = 0;
  let lastAnswer = -99;
  let shown = '';
  let held: { from: number; count: number } | undefined;

  // New sparks wait here, and go to the graphics chip together.
  let fresh: number[] = [];
  // prettier-ignore
  const spark = (x: number, y: number, at: number, life: number, vx: number, vy: number, drag: number, weight: number, [r, g, b]: Colour, much: number, kind = 0) => {
    fresh.push(x, y, at, life, vx, vy, drag, weight, r * much, g * much, b * much, kind);
    quietAt = Math.max(quietAt, at + life);
  };
  function send() {
    const count = Math.min(fresh.length / EACH, MOST);
    if (count === 0) return;
    if (next + count > MOST) next = 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, next * EACH * 4, new Float32Array(fresh), 0, count * EACH);
    const from = next;
    next += count;
    fresh = [];
    motion.wake();
    return { from, count };
  }

  /** One firework high in the sky, with the comet that carries it up. */
  function shell(
    chances: () => number,
    x: number,
    y: number,
    at: number,
    reach: number,
    colour: Colour,
    second: Colour,
  ) {
    const climb = 0.55;
    for (let step = 0; step < 34; step++) {
      const part = step / 34;
      const up = 1 - (1 - part) ** 2;
      const h = horizon + (y - horizon) * up;
      // prettier-ignore
      spark(x + (1 - up) * (chances() - 0.5) * 10 + (1 - up) * 30, h, at + part * climb, 0.35 + chances() * 0.4, (chances() - 0.5) * 14, 26, 2, 60, GOLD, 0.5);
    }
    const kind = Math.floor(chances() * 5);
    const count = Math.round(
      (kind === 2 ? 260 : 340) * (width > 700 ? 1 : 0.55) * Math.min(1, 0.45 + reach / 240),
    );
    for (let index = 0; index < count; index++) {
      // Even over a ball, so that the edge is bright and it looks round.
      const z = 1 - (2 * (index + 0.5)) / count;
      const angle = index * 2.39996 + chances() * 0.12;
      const flat = Math.sqrt(1 - z * z);
      let [dx, dy] = [flat * Math.cos(angle), z];
      let speed = reach * 2.7 * (0.93 + chances() * 0.1);
      let life = 1.5 + chances() * 0.7;
      let tint = colour;
      let glitters = 0;
      let weight = 46;
      if (kind === 1 && index % 3 === 0) {
        // A heart of another colour.
        speed *= 0.5;
        tint = second;
      } else if (kind === 2) {
        // Long golden branches that hang down like a willow.
        speed *= 0.8 + chances() * 0.25;
        life = 2.3 + chances();
        tint = GOLD;
        glitters = 1;
        weight = 74;
      } else if (kind === 3) {
        // A ring, seen from the side, around a small ball.
        if (index % 4 !== 0) {
          const turn = (index / count) * 6.283;
          [dx, dy] = [Math.cos(turn), Math.sin(turn) * 0.42 + Math.cos(turn) * 0.25];
        } else {
          speed *= 0.42;
          tint = second;
        }
      } else if (kind === 4) {
        glitters = 1;
        if (index % 2) tint = PEARL;
      }
      // prettier-ignore
      spark(x, y, at + climb, life, dx * speed, dy * speed, 2.7, weight, tint, width > 700 ? 1.5 : 0.8, glitters);
    }
  }

  /** The lights that stand on the outline of the answer, like the burning letters at a big show. */
  function stand(answer: string, from: number, burst: boolean) {
    const { size, lines, glyphs, lineWidths } = layOut(answer);
    const chances = chance(hash(answer));
    const first = Math.floor(chances() * COLOURS.length);
    const many = glyphs.length;
    const share = Math.min(1, 9 / many);
    glyphs.forEach((glyph, index) => {
      const letter = size * (glyph.raised ? 0.55 : 1);
      const x =
        place.x +
        place.width / 2 +
        (glyph.x + glyph.width / 2 - (lineWidths[glyph.line] ?? 0) / 2) * size;
      const y =
        place.y +
        place.height / 2 +
        (glyph.line - (lines - 1) / 2) * size * 1.1 -
        (glyph.raised ? size * 0.28 : 0);
      const colour = COLOURS[(first + index) % COLOURS.length] ?? GOLD;
      for (const [px, py] of lances.get(glyph.character) ?? []) {
        const [lx, ly] = [x + px * letter, y + py * letter];
        if (size > 44 && !burst) spark(lx, ly, from, 1e6, 0, 0, 1, 0, GOLD, 0.075, 2);
        if (!burst) continue;
        for (let again = 0; again < 5; again++) {
          if (chances() > share) continue;
          const angle = Math.atan2(py, px) + (chances() - 0.5) * 1.5;
          const speed = (60 + chances() * 330) * (0.5 + size / 260);
          // prettier-ignore
          spark(lx, ly, from + index * Math.min(0.03, 0.4 / many) + chances() * 0.12, 0.6 + chances() * 1.3, Math.cos(angle) * speed, Math.sin(angle) * speed - 60, 2.6, 150, again % 2 ? colour : GOLD, 0.62, again === 0 ? 1 : 0);
        }
      }
    });
  }

  const layOut = (answer: string) =>
    fit(answer, FONT, {
      width: place.width * 0.94,
      height: place.height,
      largest: width > 700 ? 190 : 104,
      lineHeight: 1.1,
      space: 0.03,
    });

  function hold(answer: string) {
    stand(answer, seconds(), false);
    const quiet = quietAt;
    held = send();
    // These burn for as long as the answer stands, so they do not count as something that will end.
    if (quietAt > 1e5) quietAt = Math.min(quiet, seconds() + 1);
  }

  function release() {
    shown = '';
    if (!held) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(
      gl.ARRAY_BUFFER,
      held.from * EACH * 4,
      new Float32Array(held.count * EACH).fill(-99),
    );
    held = undefined;
    motion.wake();
  }

  function show(answer: string, whole: string, isNew: boolean) {
    release();
    shown = answer;
    hold(answer);
    if (!isNew || wantsCalm.matches) return;
    const now = seconds();
    // Many sums in a row get one firework each. The big show is for when there is time to look.
    const isQuick = now - lastAnswer < 4;
    lastAnswer = now;
    stand(answer, now, true);
    const chances = chance(hash(whole));
    const count = isQuick ? 1 : width > 700 ? 5 : 3;
    const first = Math.floor(chances() * COLOURS.length);
    for (let index = 0; index < count; index++) {
      const side = (index + 0.5) / count + (chances() - 0.5) * 0.12;
      const reach = (width > 700 ? 150 : 80) * (0.75 + chances() * 0.6);
      // prettier-ignore
      shell(chances, width * (0.08 + side * 0.84), horizon * (0.2 + chances() * 0.34), now + index * 0.24 + chances() * 0.12, reach, COLOURS[(first + index * 2) % 7] ?? GOLD, COLOURS[(first + index * 2 + 3) % 7] ?? PEARL);
    }
    send();
  }

  /** A key sends one small light up from its button. */
  function key(name: string) {
    motion.wake();
    const from = places[name];
    if (!from || wantsCalm.matches) return;
    const now = seconds();
    const chances = chance(hash(name) + Math.round(now * 1000));
    const colour = COLOURS[hash(name) % COLOURS.length] ?? GOLD;
    const top = horizon * (0.62 + chances() * 0.22);
    const x = from.x + (width / 2 - from.x) * 0.2 + (chances() - 0.5) * 120;
    for (let step = 0; step < 20; step++) {
      const part = step / 20;
      const up = 1 - (1 - part) ** 2;
      // prettier-ignore
      spark(from.x + (x - from.x) * part, from.y + (top - from.y) * up, now + part * 0.32, 0.3, 0, 20, 2, 40, colour, 0.35);
    }
    for (let index = 0; index < 34; index++) {
      const angle = (index / 34) * 6.283;
      const speed = 70 + chances() * 70;
      // prettier-ignore
      spark(x, top, now + 0.32, 0.45 + chances() * 0.5, Math.cos(angle) * speed, Math.sin(angle) * speed, 3, 60, colour, 0.6, index % 3 ? 0 : 1);
    }
    send();
  }

  function measure() {
    const origin = canvas.getBoundingClientRect();
    width = origin.width;
    height = origin.height;
    const box = result.getBoundingClientRect();
    place = { x: box.x - origin.x, y: box.y - origin.y, width: box.width, height: box.height };
    places = {};
    let top = height;
    for (const [name, element] of Object.entries(buttons)) {
      const spot = element.getBoundingClientRect();
      places[name] = { x: spot.x - origin.x + spot.width / 2, y: spot.y - origin.y };
      top = Math.min(top, spot.y - origin.y);
    }
    horizon = top - 16;
    if (shown) {
      const again = shown;
      release();
      shown = again;
      hold(again);
    }
    motion.wake();
  }

  function draw(_: number, step: number, quality: number) {
    const calm = wantsCalm.matches;
    const sharp = Math.min(devicePixelRatio, 1.75) * Math.max(quality, 0.5);
    const [w, h] = [Math.round(width * sharp), Math.round(height * sharp)];
    if (canvas.width !== w || canvas.height !== h || sheets.length === 0) {
      canvas.width = w;
      canvas.height = h;
      for (const { texture, frame } of sheets) {
        gl.deleteTexture(texture);
        gl.deleteFramebuffer(frame);
      }
      sheets = [0, 1].map(() => {
        const texture = gl.createTexture();
        const frame = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA16F, Math.max(w, 256), Math.max(h, 256));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return { texture, frame };
      });
    }
    const [now, before] = sheets;
    if (!now || !before) return false;
    sheets = [before, now];
    const time = seconds();
    const [tw, th] = [Math.max(w, 256), Math.max(h, 256)];
    gl.bindFramebuffer(gl.FRAMEBUFFER, now.frame);
    gl.viewport(0, 0, tw, th);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(plain);
    // What was there a moment ago stays a little, so each spark draws a line behind it.
    const keep = calm ? 0 : Math.pow(0.9, step * 60);
    fade.use({ keep }).picture('before', before.texture, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(array);
    sparks.use({
      size: [width, height],
      time: calm ? Math.floor(time) : time,
      sharp: calm ? sharp * 1.5 : sharp,
    });
    gl.drawArrays(gl.POINTS, 0, MOST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(plain);
    gl.bindTexture(gl.TEXTURE_2D, now.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    night
      .use({ size: [width, height], horizon, time: calm ? 3 : time })
      .picture('light', now.texture, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return !calm;
  }

  const motion = animate(draw);
  measure();
  return { key, show, release, measure, layOut, stop: motion.stop };
}
