// Finds the largest size at which a text fits its place, in one line or in a few equal ones. No part
// of an answer may ever be hidden, so a long one gets smaller and not shorter.
const pen = document.createElement('canvas').getContext('2d');
const widths = new Map<string, number>();

/** How wide one character is, for letters of 1 pixel. Measured once and then remembered. */
export function widthOf(character: string, font: string): number {
  const name = font + character;
  let width = widths.get(name);
  if (width === undefined) {
    if (!pen) return 0.6;
    pen.font = `100px ${font}`;
    width = pen.measureText(character).width / 100;
    widths.set(name, width);
  }
  return width;
}

/** Small raised digits, as in 10⁴⁰, and the digits they stand for. */
const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹⁻';
export const lowered = (character: string) => '0123456789−'[RAISED.indexOf(character)];

export type Glyph = { character: string; raised: boolean; x: number; width: number; line: number };
export type Fit = { size: number; lines: number; glyphs: Glyph[]; lineWidths: number[] };

/** `x` and `width` count in letter sizes, from the start of the line. */
export function fit(
  text: string,
  font: string,
  place: { width: number; height: number; largest: number; lineHeight: number; space?: number },
): Fit {
  const characters = [...text];
  const { space = 0 } = place;
  let best: Fit | undefined;
  for (let lines = 1; lines <= 4; lines++) {
    const perLine = Math.ceil(characters.length / lines);
    const glyphs: Glyph[] = [];
    const lineWidths: number[] = [];
    characters.forEach((character, index) => {
      const line = Math.floor(index / perLine);
      const low = lowered(character);
      const width = low === undefined ? widthOf(character, font) : widthOf(low, font) * 0.55;
      const x = lineWidths[line] ?? 0;
      glyphs.push({ character: low ?? character, raised: low !== undefined, x, width, line });
      lineWidths[line] = x + width + space;
    });
    const size = Math.min(
      place.largest,
      place.width / Math.max(...lineWidths, 0.01),
      place.height / (lines * place.lineHeight),
    );
    if (!best || size > best.size * 1.15)
      best = { size, lines: lineWidths.length, glyphs, lineWidths };
  }
  return best as Fit;
}

/** A number that always comes out the same for the same text, and different for another. */
export function hash(text: string): number {
  let value = 2166136261;
  for (const character of text) {
    value = Math.imul(value ^ (character.codePointAt(0) ?? 0), 16777619);
  }
  value ^= value >>> 15;
  value = Math.imul(value, 2246822519);
  return (value ^ (value >>> 13)) >>> 0;
}

/** Chance that can be repeated: the same start gives the same row of numbers from 0 to 1. */
export function chance(start: number): () => number {
  let state = start;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export const wantsCalm = matchMedia('(prefers-reduced-motion: reduce)');
