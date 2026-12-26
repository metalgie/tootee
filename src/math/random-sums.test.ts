// Thousands of random sums, checked by a different method than the one that answered them.
//
// calculate.ts reads text and works step by step. This file never reads the sum's text: it makes
// the sum, so it already knows the parts. It puts them over one shared bottom, all at once. Then it
// does not work out what the answer should look like, but tests whether the one shown is true.
//
// When a check fails, fast-check prints a `seed` and a `path`. To get the same sums again, give
// both to `assert`: fc.assert(..., { seed: 123, path: '4:5' }).
// Always `await` it. Without that, a test ends before its result is known, and passes.
import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { calculate } from './calculate';

const RUNS = 5000;

/** One number: its text, and the same number as `units` divided by `scale`. */
type Part = { text: string; units: bigint; scale: bigint };
/** Numbers with × or ÷ between them. The first `divide` says nothing: no sign comes before it. */
type Term = { minus: boolean; factors: { divide: boolean; sign: string; part: Part }[] };

/**
 * A number of up to 12 digits, with a point anywhere, and maybe a minus. How many digits is picked
 * first: picked evenly, nearly every number below a trillion has 11 or 12 of them.
 */
const part = fc
  .record({
    digits: fc.integer({ min: 1, max: 12 }).chain((length) => fc.nat({ max: 10 ** length - 1 })),
    decimals: fc.nat({ max: 12 }),
    minus: fc.constantFrom('', '', '', '-', '−'),
  })
  .map(({ digits, decimals, minus }): Part => {
    const padded = String(digits).padStart(decimals + 1, '0');
    const at = padded.length - decimals;
    return {
      text: minus + padded.slice(0, at) + (decimals ? '.' + padded.slice(at) : ''),
      units: BigInt(minus ? -digits : digits),
      scale: 10n ** BigInt(decimals),
    };
  });

const factor = fc.boolean().chain((divide) =>
  fc.record({
    divide: fc.constant(divide),
    sign: divide ? fc.constantFrom('÷', '/') : fc.constantFrom('×', '*'),
    part,
  }),
);

const sums = fc.array(
  fc.record({ minus: fc.boolean(), factors: fc.array(factor, { minLength: 1, maxLength: 5 }) }),
  { minLength: 1, maxLength: 6 },
);

const product = (numbers: bigint[]) => numbers.reduce((a, b) => a * b, 1n);

/** The sum as a person would type it. */
const write = (terms: Term[], space: string) =>
  terms
    .map(
      ({ minus, factors }, i) =>
        (i === 0 ? '' : space + (minus ? '-' : '+') + space) +
        factors.map(({ sign, part }, j) => (j === 0 ? '' : sign) + part.text).join(''),
    )
    .join('');

/** The true answer as `top / bottom`. The bottom is 0 if the sum divides by zero. */
function truth(terms: Term[]) {
  const over = terms.map(({ minus, factors }, i) => {
    const isBelow = (j: number) => j > 0 && factors[j]?.divide === true;
    // Dividing by units/scale is the same as multiplying by scale/units.
    const top = product(factors.map(({ part }, j) => (isBelow(j) ? part.scale : part.units)));
    const bottom = product(factors.map(({ part }, j) => (isBelow(j) ? part.units : part.scale)));
    return { top: minus && i > 0 ? -top : top, bottom };
  });
  const bottom = product(over.map((term) => term.bottom));
  if (bottom === 0n) return { top: 0n, bottom };
  const top = over.reduce((sum, term) => sum + (term.top * bottom) / term.bottom, 0n);
  return bottom < 0n ? { top: -top, bottom: -bottom } : { top, bottom };
}

const SMALL_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** Reads a shown answer back as `digits × 10^power`. Fails if it is not written as agreed. */
function readBack(answer: string) {
  const found = /^(≈?)(−?)(\d+)(?:\.(\d*[1-9]))?(?:×10(⁻?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+))?$/.exec(answer);
  expect(found, `"${answer}" is not written the way tootee writes answers`).not.toBeNull();
  const [, about, minus, whole = '', decimals = '', below, raised = ''] = found ?? [];
  const power = Number([...raised].map((digit) => SMALL_DIGITS.indexOf(digit)).join(''));
  return {
    rounded: about === '≈',
    digits: BigInt(whole + decimals) * (minus ? -1n : 1n),
    power: (below ? -power : power) - decimals.length,
    written: (whole + decimals).replace(/^0/, '').length,
  };
}

const size = (n: bigint) => (n < 0n ? -n : n);

/** Fails unless `answer` is a true way to show the number `top / bottom`. */
function checkShown(answer: string, top: bigint, bottom: bigint) {
  const shown = readBack(answer);
  // Give the shown number and the true one the same bottom, so that whole numbers can be compared.
  const up = 10n ** BigInt(Math.max(shown.power, 0));
  const down = 10n ** BigInt(Math.max(-shown.power, 0));
  const shownTop = shown.digits * up * bottom;
  const trueTop = top * down;

  // ≈ is there exactly when the shown number is not the true one.
  expect(shown.rounded).toBe(shownTop !== trueTop);
  if (!shown.rounded) {
    expect(shown.written).toBeLessThanOrEqual(30);
    return;
  }

  // Rounded to 15 digits: one step of the 15th digit is worth 10^place.
  const significant = String(size(shown.digits));
  expect(significant.replace(/0+$/, '').length).toBeLessThanOrEqual(15);
  // At 1000… the numbers just below it have finer steps, so there the true one must be closer.
  const roundedUpToPowerOfTen = /^10*$/.test(significant) && size(trueTop) < size(shownTop) ? 1 : 0;
  const place = shown.power + significant.length - 15 - roundedUpToPowerOfTen;
  const step = 10n ** BigInt(Math.max(place, 0)) * bottom * down;
  const stepBelow = 10n ** BigInt(Math.max(-place, 0));
  const off = size(shownTop - trueTop) * stepBelow * 2n;
  expect(off <= step, 'more than half a step away').toBe(true);
  if (off === step) expect(size(shownTop) > size(trueTop), 'half goes away from zero').toBe(true);

  // It was only rounded because it does not fit in 30 digits, or never ends.
  const wholeDigits = String(size(top) / bottom).replace(/^0$/, '').length;
  const room = 30 - wholeDigits;
  if (room >= 0) expect((top * 10n ** BigInt(room)) % bottom, 'would have fitted').not.toBe(0n);
}

test(`${RUNS} random sums are answered truthfully`, async () => {
  await fc.assert(
    fc.property(sums, fc.constantFrom('', ' '), (terms, space) => {
      const sum = write(terms, space);
      const { top, bottom } = truth(terms);
      const outcome = calculate(sum);
      if (bottom === 0n) {
        expect(outcome).toEqual({ problem: expect.stringContaining('by zero') });
        return;
      }
      expect(outcome).toHaveProperty('answer');
      if ('answer' in outcome) checkShown(outcome.answer, top, bottom);
    }),
    { numRuns: RUNS },
  );
});

test(`${RUNS} random sums are carried on truthfully`, async () => {
  const signs = fc.constantFrom('+', '-', '×', '÷');
  await fc.assert(
    fc.property(sums, signs, sums, (terms, sign, more) => {
      const before = truth(terms);
      const [first, ...others] = more;
      if (!first) return;
      const next = truth([first]);
      // `truth` never looks at the minus of a first term, so 0 goes before the other terms.
      const zero: Term = {
        minus: false,
        factors: [{ divide: false, sign: '', part: { text: '0', units: 0n, scale: 1n } }],
      };
      const rest = truth([zero, ...others]);

      // The answer so far, together with the first term of the new line.
      let top = before.top * next.top;
      let bottom = before.bottom * next.bottom;
      if (sign === '÷') {
        top = before.top * next.bottom;
        bottom = before.bottom * next.top;
      } else if (sign !== '×') {
        const added = next.top * before.bottom;
        top = before.top * next.bottom + (sign === '+' ? added : -added);
      }
      // Dividing by 1÷2×3 is not the same as ÷1÷2×3, so only one number may follow a ÷.
      fc.pre(sign !== '÷' || first.factors.length === 1);

      const outcome = calculate(`${write(terms, '')}\n${sign}${write(more, '')}`);
      top = top * rest.bottom + rest.top * bottom;
      bottom *= rest.bottom;
      if (bottom === 0n || next.bottom === 0n) {
        expect(outcome).toEqual({ problem: expect.stringContaining('by zero') });
        return;
      }
      expect(outcome).toHaveProperty('answer');
      if (bottom < 0n) [top, bottom] = [-top, -bottom];
      if ('answer' in outcome) checkShown(outcome.answer, top, bottom);
    }),
    { numRuns: RUNS },
  );
});

test(`${RUNS} random amounts of cents agree with whole-number math`, async () => {
  const inCents = (cents: number) => (cents / 100).toFixed(2);
  const cents = fc.nat({ max: 1_000_000 });
  await fc.assert(
    fc.property(cents, cents, (a, b) => {
      const tidy = (n: number) => inCents(Math.abs(n)).replace(/\.?0+$/, '');
      expect(calculate(`${inCents(a)}+${inCents(b)}`)).toEqual({ answer: tidy(a + b) });
      const less = (a < b ? '−' : '') + tidy(a - b);
      expect(calculate(`${inCents(a)}-${inCents(b)}`)).toEqual({ answer: less });
    }),
    { numRuns: RUNS },
  );
});

test(`${RUNS} random texts are never answered unless they are really a sum`, async () => {
  // Written the other way around from calculate.ts: one pattern for the whole text.
  const number = String.raw` *(?:[-−] *)?(?:\d+\.?\d*|\.\d+) *`;
  const more = `(?:[-−+*×/÷]${number})*`;
  // A line after the first carries on, so it starts with a sign. It may also be empty.
  const wholeSum = new RegExp(`^${number}${more}(?:\n *${more})*$`);
  const text = fc.string({ unit: fc.constantFrom(...'0123..+-−*×/÷ ,e(x=\n'), maxLength: 12 });
  await fc.assert(
    fc.property(text, (sum) => {
      const outcome = calculate(sum);
      // A division by zero is reported at once, whatever comes after it.
      if ('problem' in outcome && outcome.problem.includes('by zero')) {
        expect(sum).toMatch(/[/÷] *[-−]? *[0.]+(?![\d.])/);
      } else {
        expect('answer' in outcome).toBe(wholeSum.test(sum));
      }
    }),
    { numRuns: RUNS },
  );
});
