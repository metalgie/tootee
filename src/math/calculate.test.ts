// The promise of the whole project: every answer is right.
// These are sums worked out by hand. Thousands of random ones are in random-sums.test.ts.
import { describe, expect, test } from 'vitest';
import { calculate, MAX_SUM_LENGTH } from './calculate';

/** Checks sums whose right answers are written next to them. */
const eachIsRight = (sums: [sum: string, answer: string][]) =>
  test.each(sums)('%j = %s', (sum, answer) => {
    expect(calculate(sum)).toEqual({ answer });
  });

describe('adding is exact', () => {
  eachIsRight([
    ['0.1+0.2', '0.3'], // ordinary computer math says 0.30000000000000004
    ['1.005+0.005', '1.01'],
    ['0.7+0.1', '0.8'],
    ['0.5+0.5', '1'],
    ['0+0', '0'],
    ['100+200', '300'], // the zeros at the end of a whole number must stay
    ['0.001+0.0002', '0.0012'], // the zeros after the point must stay
    ['9007199254740992+1', '9007199254740993'], // ordinary computer math loses the 1
    ['99999999999999999999.99+0.01', '100000000000000000000'],
    ['0.00000000000000000001+1', '1.00000000000000000001'],
  ]);
});

describe('subtracting, multiplying and dividing are exact', () => {
  eachIsRight([
    ['0.3-0.1', '0.2'], // ordinary computer math says 0.19999999999999998
    ['5-5', '0'],
    ['2-5', '−3'],
    ['0.1-0.35', '−0.25'],
    ['0.1×3', '0.3'], // ordinary computer math says 0.30000000000000004
    ['1.1×1.1', '1.21'],
    ['1.50×2', '3'],
    ['6÷2', '3'],
    ['5÷1', '5'],
    ['1÷8', '0.125'],
    ['4.35×100', '435'], // ordinary computer math says 434.99999999999994
    ['0÷5', '0'],
  ]);
});

describe('any number of steps, × and ÷ before + and -, otherwise left to right', () => {
  eachIsRight([
    ['2+3×4', '14'],
    ['2×3+4', '10'],
    ['20-2×3', '14'],
    ['10-2-3', '5'],
    ['10-2+3', '11'],
    ['12÷3÷2', '2'],
    ['12÷3×2', '8'],
    ['2×3+4×5-6÷2', '23'],
    ['1+2+3+4+5+6+7+8+9+10', '55'],
    ['1÷3×3', '1'], // rounding between the steps would give 0.999…
    ['1÷3+1÷3+1÷3', '1'],
    ['1÷7×7-1', '0'],
  ]);
});

describe('a minus where a number should start makes that number negative', () => {
  eachIsRight([
    ['-5+2', '−3'],
    ['-5', '−5'],
    ['5×-2', '−10'],
    ['5--2', '7'],
    ['5+-2', '3'],
    ['-6÷-2', '3'],
    ['6÷-4', '−1.5'],
    ['1÷-0.5', '−2'], // the two numbers have different bottoms: 1/1 and -5/10
    ['-2×3+1', '−5'],
    ['5 - -2', '7'],
    ['-0', '0'], // there is no such thing as minus zero
    ['0×-5', '0'],
  ]);
});

describe('every usual way of writing a sum is read', () => {
  eachIsRight([
    ['9−4', '5'],
    ['5−−2', '7'],
    ['2*3', '6'],
    ['7/2', '3.5'],
    ['007+1', '8'],
    ['.1+.2', '0.3'],
    ['.25+.5', '0.75'], // more than one digit after a point that comes first
    ['5.+1', '6'],
    [' 0.1 + 0.2 ', '0.3'],
    ['1', '1'],
    ['0.50', '0.5'],
  ]);
});

// How answers are shown is decided in docs/adr/0003-showing-answers.md.
describe('an answer that cannot be shown exactly is rounded to 15 digits and marked ≈', () => {
  eachIsRight([
    ['1÷3', '≈0.333333333333333'],
    ['2÷3', '≈0.666666666666667'],
    ['-2÷3', '≈−0.666666666666667'],
    ['200÷3', '≈66.6666666666667'],
    ['350÷3', '≈116.666666666667'], // just above a power of ten, and the last digit rounds up
    ['100000000000000÷3', '≈33333333333333.3'], // only one of the 15 digits is after the point
    ['1÷700', '≈0.00142857142857143'],
    ['1÷105', '≈0.00952380952380952'], // just below a power of ten, and still 15 digits
    ['1000000-1÷3', '≈999999.666666667'],
    // The rounding carries all the way up. The zeros at the end say nothing, so they go.
    ['1-1÷3000000000000000000', '≈1'],
    ['100-1÷3000000000000000000', '≈100'],
  ]);
});

describe('an answer that ends is exact up to 30 digits', () => {
  const nines = '9'.repeat(30);
  eachIsRight([
    [nines + '+0', nines],
    [nines + '+1', '1×10³⁰'], // 31 digits, and still exact when written this way
    [nines + '+2', '≈1×10³⁰'],
    ['0.' + nines, '0.' + nines],
    ['0.' + nines + '9', '≈1'],
    ['1.' + '0'.repeat(28) + '1', '1.' + '0'.repeat(28) + '1'],
    ['1.' + '0'.repeat(29) + '1', '≈1'],
    ['999999999999999×999999999999999', '999999999999998000000000000001'],
  ]);
});

describe('half is rounded away from zero', () => {
  // Each has 15 digits, then a 5, then too many zeros to be shown in full.
  const zeros = '0'.repeat(20);
  eachIsRight([
    ['1234567890123425' + zeros, '≈1.23456789012343×10³⁵'],
    ['1234567890123435' + zeros, '≈1.23456789012344×10³⁵'],
    ['-1234567890123425' + zeros, '≈−1.23456789012343×10³⁵'],
    ['1234567890123424' + zeros, '≈1.23456789012342×10³⁵'],
    ['9999999999999995' + zeros, '≈1×10³⁶'],
    ['0.' + zeros + '1234567890123425', '≈1.23456789012343×10⁻²¹'],
  ]);
});

describe('very large and very small answers are written with a power of ten', () => {
  const large = '1' + '0'.repeat(40);
  const small = '0.' + '0'.repeat(39) + '1';
  eachIsRight([
    [large, '1×10⁴⁰'], // exact, so no ≈
    ['-25×' + large, '−2.5×10⁴¹'],
    [small, '1×10⁻⁴⁰'],
    [large + '÷3', '≈3.33333333333333×10³⁹'],
    // Written out, a rounded answer this large would end in zeros that are not really there.
    ['1000000000000000÷3', '≈333333333333333'],
    ['10000000000000000÷3', '≈3.33333333333333×10¹⁵'],
    ['1000000000000000-1÷3', '≈1×10¹⁵'],
    ['1÷300000', '≈0.00000333333333333333'],
    ['1÷3000000', '≈3.33333333333333×10⁻⁷'],
  ]);
});

// A new line is a sum carried on: 1+2 = and then ×3 is kept as two lines.
describe('each new line carries on from the exact answer of everything before it', () => {
  eachIsRight([
    ['1÷3\n×3', '1'],
    ['1+2\n×3', '9'], // the × is for the whole answer, not only for the 2
    ['1+1÷3\n×3', '4'],
    ['2×3+1\n÷7', '1'],
    ['1÷3\n+2×3', '≈6.33333333333333'], // and in the new line × still goes before +
    ['1÷3\n−1÷3', '0'],
    ['1÷3\n×-3', '−1'],
    ['1÷3\n+1\n×3', '4'],
    ['1÷3\n', '≈0.333333333333333'],
  ]);

  test.each([
    ['1+\n2', 'not finished'],
    ['1+\n+2', 'not finished'],
    ['5×-\n3', 'not finished'],
    ['\n+2', 'not finished'],
    ['1\n2', 'sign is missing'],
    ['1÷3\n×', 'not finished'],
    ['1÷3\n÷0', 'by zero'],
  ])('%j is refused', (sum, reason) => {
    expect(calculate(sum)).toEqual({ problem: expect.stringContaining(reason) });
  });
});

// Refusing is always better than guessing: a guess could be a wrong answer.
describe('refuses what is unclear, and says why in plain words', () => {
  test.each([
    ['', 'first'],
    ['   ', 'first'],
    ['5÷0', 'by zero'],
    ['0÷0', 'by zero'],
    ['1+5÷0.00×2', 'by zero'],
    ['5÷-0', 'by zero'],
    ['1+', 'not finished'],
    ['2×', 'not finished'],
    ['1+2-', 'not finished'],
    ['5×-', 'not finished'],
    ['-', 'not finished'],
    ['+', '"+" needs a number before it'],
    ['+1', '"+" needs a number before it'],
    ['5+×2', '"×" needs a number before it'],
    ['5-+2', '"+" needs a number before it'],
    ['2**3', '"*" needs a number before it'],
    ['5---2', 'minus signs'],
    ['--5', 'minus signs'],
    ['1..2+3', 'point'],
    ['1.2.3+3', 'point'],
    ['.+1', 'point'],
    ['1 2+3', 'sign is missing'],
    ['1+2 3', 'sign is missing'],
    ['1 .5', 'sign is missing'],
    ['1,5+2', '","'],
    ['1e5+1', '"e"'],
    ['0x1+1', '"x"'],
    ['2x3', '"x"'],
    ['2^3', '"^"'],
    ['5²', '"²"'], // ² has its own key on French keyboards
    ['50%', '"%"'],
    ['≈0.333333333333333×3', 'rounded answer'], // using it as if it were exact would not give 1
    ['(1+2)×3', '"("'],
    ['٣+1', '"٣"'],
    ['2😀3', '"😀"'],
    ['alert(1)+1', '"a"'], // typed text is never run as code
  ])('"%s"', (sum, reason) => {
    expect(calculate(sum)).toEqual({ problem: expect.stringContaining(reason) });
  });
});

describe('the longest sum allowed', () => {
  test('is worked out, and one character more is refused', () => {
    const longest = '1'.repeat(MAX_SUM_LENGTH - 2) + '+1';
    expect(calculate(longest)).toEqual({ answer: '≈1.11111111111111×10⁹⁹⁷' });
    expect(calculate('1' + longest)).toEqual({ problem: expect.stringContaining('too long') });
  });

  // Each kind of sum that makes the fractions, or the digits after the point, as long as possible.
  test.each(['1÷7+', '.1÷.7÷', '9×', '.1×', '1÷97-', '.3-', '1÷', '÷7\n', '+.7\n'])(
    'takes no time a person could notice, when made of %s',
    (piece) => {
      const count = Math.floor((MAX_SUM_LENGTH - 1) / piece.length);
      // A piece that starts with a sign needs a number before it.
      const sum = /^\d|^\./.test(piece) ? piece.repeat(count) + '7' : '7' + piece.repeat(count);
      expect(calculate(sum)).toHaveProperty('answer');
      // It takes less than a millisecond. The computer may be busy with something else for a moment,
      // so the fastest of a few tries counts.
      const tries = [1, 2, 3, 4, 5].map(() => {
        const start = performance.now();
        calculate(sum);
        return performance.now() - start;
      });
      expect(Math.min(...tries)).toBeLessThan(50);
    },
  );
});
