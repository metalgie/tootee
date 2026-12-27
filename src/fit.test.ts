// Checks where the texts on the round dial go, by doing the geometry again the other way around.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { layOut, partsOfAnswer, partsOfSum, type Fit } from './fit';

/** The engraved ring begins at 0.7 from the middle. */
const RING = 0.7;
/** How far from the middle the corners of a text are. Both `top` and `bottom` count downwards. */
const reach = ({ width }: Fit, top: number, bottom: number) =>
  Math.hypot(width / 2, Math.max(Math.abs(top), Math.abs(bottom)));

const longest = ['−0.' + '7'.repeat(30), '9'.repeat(30), '≈−2.33333333333333×10⁻⁹⁹¹'];

test('a short answer is as large as it gets, in the middle of the dial', () => {
  const { result, border } = layOut('1+2', '3');
  expect(result?.size).toBeCloseTo(0.37, 2);
  expect(result?.middle).toBe(0);
  expect(border).toBeGreaterThan((result?.height ?? 1) / 2 - 0.05);
});

test('the longest answers have large letters: more than on the prototype', () => {
  for (const answer of longest) {
    const { result } = layOut(answer.slice(0, 20), answer);
    // On the prototype they were about 0.11 on a phone, and 0.13 on a computer.
    expect(result?.size).toBeGreaterThan(0.15);
  }
});

test('there is room for ≈ and raised digits in the font of any device', () => {
  // Our font does not have them. These are their widths in DejaVu Sans, which Linux uses: the widest of
  // the usual ones.
  const least = { '≈': 0.838, '⁻': 0.528, '⁹': 0.401 };
  const emsOf = (answer: string) => layOut('1', answer).result?.ems ?? 0;
  for (const [character, width] of Object.entries(least)) {
    // Five more of them take at least this much more room on the one line.
    const more = emsOf('1'.repeat(2) + character.repeat(6)) - emsOf('1'.repeat(2) + character);
    expect(more / 5).toBeGreaterThan(width);
  }
});

test('an answer that is easy to read on one line stays on one', () => {
  const { result } = layOut('22÷7', '≈3.14285714285714');
  expect(result?.height).toBeCloseTo((result?.size ?? 0) * 1.12);
});

describe('whatever is typed', () => {
  const sums = fc.string({ unit: fc.constantFrom(...'0123456789.+×÷−()'), maxLength: 1000 });
  const answers = fc.oneof(
    fc.stringMatching(/^−?\d{1,30}$/),
    fc.stringMatching(/^≈−?\d\.\d{14}×10⁻?[⁴-⁹]{1,3}$/),
  );

  test('a sum stays inside the ring', async () => {
    await fc.assert(
      fc.property(sums, (shown) => {
        const { sum } = layOut(shown);
        expect(reach(sum, -sum.height / 2, sum.height / 2)).toBeLessThan(RING);
        expect(sum.size).toBeGreaterThanOrEqual(0.065);
      }),
    );
  });

  test('an answer stays inside the ring, and never runs into its sum', async () => {
    await fc.assert(
      fc.property(sums, answers, (shown, answer) => {
        const { sum, border = 0, result } = layOut(shown, answer);
        if (!result) throw new Error('the answer has no place');
        const top = result.middle - result.height / 2;
        expect(reach(result, top, result.middle + result.height / 2)).toBeLessThan(RING);
        expect(reach(sum, -border - sum.height, -border)).toBeLessThan(RING);
        expect(top).toBeGreaterThan(-border);
        // Large enough to read on the smallest phone, whose dial is 120 pixels.
        expect(result.size * 120).toBeGreaterThan(15);
      }),
    );
  });
});

test('lines end before a sign, and nothing gets lost', () => {
  expect(partsOfSum('(1÷3)×−2+4')).toEqual(['(1', '÷3)', '×−2', '+4']);
  expect(partsOfAnswer('≈3.3×10³⁹')).toEqual(['≈3.3', '×10³⁹']);
  expect(partsOfAnswer('')).toEqual(['']);
});

test('the longest sum is laid out in an instant', () => {
  const start = performance.now();
  for (let count = 0; count < 100; count++) layOut('12+'.repeat(60 + count), '3');
  // Together far below one picture on the screen for each, also on a slow computer.
  expect((performance.now() - start) / 100).toBeLessThan(5);
});
