// A little help with WebGL, the part of the browser that lets the graphics chip draw.
export type Uniforms = Record<string, number | number[] | Float32Array>;

export class Program {
  readonly program: WebGLProgram;
  #places = new Map<string, WebGLUniformLocation | null>();

  constructor(
    readonly gl: WebGL2RenderingContext,
    vertex: string,
    fragment: string,
  ) {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('No shader');
      gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed');
      }
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getProgramInfoLog(program) ?? 'Program failed');
    }
    this.program = program;
  }

  at(name: string) {
    let place = this.#places.get(name);
    if (place === undefined) {
      place = this.gl.getUniformLocation(this.program, name);
      this.#places.set(name, place);
    }
    return place;
  }

  use(values: Uniforms = {}) {
    const { gl } = this;
    gl.useProgram(this.program);
    for (const [name, value] of Object.entries(values)) {
      const place = this.at(name);
      if (typeof value === 'number') gl.uniform1f(place, value);
      else if (value.length === 2) gl.uniform2fv(place, value);
      else if (value.length === 3) gl.uniform3fv(place, value);
      else if (value.length === 4) gl.uniform4fv(place, value);
      else gl.uniform1fv(place, value);
    }
    return this;
  }

  /** Puts a picture where the shader expects one. */
  picture(name: string, texture: WebGLTexture, unit: number) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(this.at(name), unit);
    return this;
  }
}

/** Covers the whole picture with one triangle, so that the fragment shader runs for each pixel. */
export const WHOLE = `out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Soft random clouds of numbers. Many of the pictures here start from this. */
export const NOISE = `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x),
             mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += size * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    size *= 0.5;
  }
  return sum;
}`;

export function connect(canvas: HTMLCanvasElement, alpha = false) {
  return canvas.getContext('webgl2', {
    alpha,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  });
}

/**
 * Calls `draw` for every picture of the animation, with the seconds since the start and since the
 * last one. If the computer cannot keep up, `quality` goes down and the design draws fewer pixels.
 * `draw` returns false when nothing moves any more, and then it rests until `wake`.
 */
export function animate(draw: (time: number, step: number, quality: number) => boolean) {
  let last = 0;
  let quality = 1;
  let slow = 0;
  let good = 0;
  let frame = 0;
  const loop = (now: number) => {
    frame = 0;
    const gap = last ? now - last : 16;
    last = now;
    if (gap > 24 && gap < 250) {
      slow += 1;
      good = 0;
    } else if (++good > 90) slow = 0;
    if (slow > 24 && quality > 0.4) {
      quality *= 0.8;
      slow = 0;
    }
    if (draw(now / 1000, Math.min(gap, 50) / 1000, quality)) frame = requestAnimationFrame(loop);
    else last = 0;
  };
  const wake = () => {
    frame ||= requestAnimationFrame(loop);
  };
  wake();
  return { wake, stop: () => cancelAnimationFrame(frame) };
}
