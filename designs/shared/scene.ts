// One picture behind the whole calculator, drawn by the graphics chip. Each design gives its own
// shader; this file tells the shader where things are, when keys were pressed, and what the answer is.
import { fit, hash, wantsCalm } from './fit';
import { animate, connect, NOISE, Program, WHOLE } from './gl';

/** What every shader can use. Places are in pixels from the top left. */
const COMMON = `in vec2 uv;
out vec4 color;
uniform vec2 size;
uniform vec2 pointer;     // where the mouse is, from -1 to 1, following slowly
uniform vec4 place;       // where the answer is: middle, and half its width and height
uniform vec4 pad;         // the same for the buttons
uniform float letter; // how tall the answer is written
uniform float time, age, has, hand, sharp, seed;
uniform float presses[24]; // the last six keys: x, y, seconds ago, not used
uniform sampler2D words;
${NOISE}
float ink(vec2 p, float blur) {
  vec2 q = (p - place.xy) / (place.zw * 2.0) + 0.5;
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 0.0;
  return textureLod(words, q, blur).a * has;
}
// Rings that run out from each key that was pressed.
float rings(vec2 p, float speed, float narrow) {
  float sum = 0.0;
  for (int i = 0; i < 6; i++) {
    float since = presses[i * 4 + 2];
    if (since > 3.0) continue;
    float d = length(p - vec2(presses[i * 4], presses[i * 4 + 1]));
    float front = (d - since * speed) * narrow;
    sum += sin(front) * exp(-front * front * 0.06) * exp(-since * 1.9);
  }
  return sum;
}
`;

export type Look = {
  font: string;
  /** The largest letter size of the answer, on a wide screen and on a phone. */
  largest: [number, number];
  /** How much of the width the small sum above an answer may use. A round dial has less there. */
  sumWidth?: number;
  align?: 'left' | 'center';
  /** Whether the shader draws the digits itself, as metal or as a carving. */
  drawsDigits?: boolean;
  /** Whether nothing moves until something happens. Then it uses no power at all. */
  rests?: boolean;
  shader: string;
};

export function layOut(answer: string, look: Look, width: number, height: number, isWide: boolean) {
  const { size, lines, glyphs, lineWidths } = fit(answer, look.font, {
    width: width * 0.97,
    height,
    largest: look.largest[isWide ? 0 : 1],
    lineHeight: 1.12,
    space: 0.01,
  });
  return glyphs.map((glyph) => {
    const line = lineWidths[glyph.line] ?? 0;
    const start = look.align === 'left' ? 0 : width / 2 - (line * size) / 2;
    return {
      character: glyph.character,
      size: size * (glyph.raised ? 0.55 : 1),
      left: start + (glyph.x + glyph.width / 2) * size,
      top:
        height / 2 + (glyph.line - (lines - 1) / 2) * size * 1.12 - (glyph.raised ? size * 0.3 : 0),
    };
  });
}

type Parts = {
  canvas: HTMLCanvasElement;
  result: HTMLElement;
  buttons: Record<string, HTMLElement>;
};
/** Room around the answer in its picture, so that shadows are not cut off. */
const MARGIN = 40;

export function paint(look: Look, { canvas, result, buttons }: Parts) {
  const context = connect(canvas);
  if (!context) return undefined;
  const gl = context;
  const program = new Program(gl, WHOLE, COMMON + look.shader);
  gl.bindVertexArray(gl.createVertexArray());
  const words = gl.createTexture();
  const sheet = document.createElement('canvas');
  const pen = sheet.getContext('2d', { willReadFrequently: false });

  let size = [1, 1];
  let box = { x: 0, y: 0, width: 1, height: 1 };
  let pad = [0, 0, 1, 1];
  let isWide = true;
  let shown = '';
  let letter = 100;
  let began = -99;
  let seed = 0;
  let ticks = 0;
  let hand = 0;
  let turnFrom = 0;
  let turnAt = -99;
  let turnLong = 0.2;
  let busyUntil = 0;
  const presses = new Float32Array(24).fill(99);
  let slot = 0;
  const pointer = [0, 0];
  const goal = [0, 0];
  const seconds = () => performance.now() / 1000;

  /** Writes the answer on a picture of its own, for the shader to cut, polish or mirror. */
  function write() {
    if (!pen) return;
    const [w, h] = [box.width + MARGIN * 2, box.height + MARGIN * 2];
    const scale = Math.min(2, 2048 / w);
    sheet.width = Math.ceil(w * scale);
    sheet.height = Math.ceil(h * scale);
    pen.scale(scale, scale);
    pen.textAlign = 'center';
    pen.textBaseline = 'alphabetic';
    const glyphs = layOut(shown, look, box.width, box.height, isWide);
    letter = glyphs[0]?.size ?? letter;
    for (const { character, size, left, top } of glyphs) {
      pen.font = `${size}px ${look.font}`;
      pen.fillText(character, left + MARGIN, top + MARGIN + size * 0.35);
    }
    gl.bindTexture(gl.TEXTURE_2D, words);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  function measure() {
    const origin = canvas.getBoundingClientRect();
    size = [origin.width, origin.height];
    isWide = innerWidth >= 960;
    const at = (element: Element) => {
      const spot = element.getBoundingClientRect();
      return { x: spot.x - origin.x, y: spot.y - origin.y, width: spot.width, height: spot.height };
    };
    box = at(result);
    const first = Object.values(buttons)[0]?.closest('.buttons');
    if (first) {
      const all = at(first);
      pad = [all.x + all.width / 2, all.y + all.height / 2, all.width / 2, all.height / 2];
    }
    write();
    motion.wake();
  }

  const handAt = (now: number) => {
    const part = Math.min((now - turnAt) / turnLong, 1);
    // Quick, a hair too far, and back: how a good watch hand moves.
    const eased = part >= 1 ? 1 : 1 - Math.exp(-part * 6) * Math.cos(part * 9);
    return turnFrom + (ticks - turnFrom) * eased;
  };
  function turn(by: number, long: number) {
    const now = seconds();
    turnFrom = wantsCalm.matches ? ticks + by : handAt(now);
    ticks += by;
    turnAt = now;
    turnLong = long;
  }

  function wake(long: number) {
    busyUntil = Math.max(busyUntil, seconds() + long);
    motion.wake();
  }

  function key(_: string, button: HTMLElement | undefined) {
    if (button && !wantsCalm.matches) {
      const origin = canvas.getBoundingClientRect();
      const spot = button.getBoundingClientRect();
      presses.set(
        [spot.x - origin.x + spot.width / 2, spot.y - origin.y + spot.height / 2, seconds(), 0],
        slot * 4,
      );
      slot = (slot + 1) % 6;
    }
    turn(1, 0.35);
    wake(3);
  }

  function show(answer: string, whole: string, isNew: boolean) {
    shown = answer;
    seed = (hash(whole) % 1000) / 1000;
    began = isNew && !wantsCalm.matches ? seconds() : -99;
    if (isNew) turn(60, 1.5);
    write();
    wake(4);
  }

  function release() {
    shown = '';
    motion.wake();
  }

  function draw(now: number, step: number, quality: number) {
    const calm = wantsCalm.matches;
    const dense = Math.min(devicePixelRatio, 2) * Math.max(quality, 0.45);
    const [w, h] = [Math.round((size[0] ?? 1) * dense), Math.round((size[1] ?? 1) * dense)];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const time = seconds();
    let far = 0;
    for (const index of [0, 1]) {
      const gap = (goal[index] ?? 0) - (pointer[index] ?? 0);
      pointer[index] = (pointer[index] ?? 0) + gap * Math.min(step * 4, 1);
      far += Math.abs(gap);
    }
    hand = handAt(time);
    const since = Float32Array.from(presses, (value, index) =>
      index % 4 === 2 ? time - value : value,
    );
    for (let index = 2; index < 24; index += 4) if (presses[index] === 99) since[index] = 99;
    gl.viewport(0, 0, w, h);
    program
      .use({
        size,
        pointer: calm ? [0, 0] : pointer,
        place: [
          box.x + box.width / 2,
          box.y + box.height / 2,
          box.width / 2 + MARGIN,
          box.height / 2 + MARGIN,
        ],
        pad,
        time: calm ? 20 : now % 3600,
        age: Math.min(time - began, 99),
        has: shown ? 1 : 0,
        hand,
        letter,
        sharp: dense,
        seed,
        presses: since,
      })
      .picture('words', words, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (calm) return false;
    return !look.rests || time < busyUntil || far > 0.002;
  }

  const motion = animate(draw);
  const follow = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || wantsCalm.matches) return;
    goal[0] = (event.clientX / innerWidth) * 2 - 1;
    goal[1] = (event.clientY / innerHeight) * 2 - 1;
    motion.wake();
  };
  addEventListener('pointermove', follow);
  measure();
  return {
    key,
    show,
    release,
    measure,
    stop() {
      motion.stop();
      removeEventListener('pointermove', follow);
    },
  };
}
