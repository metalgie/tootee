// The promise of the whole project: every answer is right.
import { describe, expect, test } from 'vitest';
import { calculate, MAX_SUM_LENGTH } from './calculate';

describe('adding is exact', () => {
  test.each([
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
  ])('%s = %s', (sum, answer) => {
    expect(calculate(sum)).toEqual({ answer });
  });

  test('agrees with whole-number adding for hundreds of random amounts of cents', () => {
    const inCents = (cents: number) => (cents / 100).toFixed(2);
    for (let i = 0; i < 500; i++) {
      const a = Math.floor(Math.random() * 1_000_000);
      const b = Math.floor(Math.random() * 1_000_000);
      const answer = inCents(a + b).replace(/\.?0+$/, '');
      const sum = `${inCents(a)}+${inCents(b)}`;
      expect(calculate(sum), sum).toEqual({ answer: answer || '0' });
    }
  });
});

test.each([
  ['007+1', '8'],
  ['.1+.2', '0.3'],
  ['5.+1', '6'],
  [' 0.1 + 0.2 ', '0.3'],
])('reads the other ways of writing a sum: "%s"', (sum, answer) => {
  expect(calculate(sum)).toEqual({ answer });
});

// Refusing is always better than guessing: a guess could be a wrong answer.
test.each([
  '',
  '+',
  '1',
  '1+',
  '+1',
  '1+2+3',
  '1..2+3',
  '.+1',
  '1,5+2',
  '1e5+1',
  '1 2+3',
  '1+2 3',
  '0x1+1',
  '1-1',
])('refuses "%s" instead of guessing', (sum) => {
  expect(calculate(sum)).toEqual({ problem: expect.any(String) });
});

test('never runs typed text as code', () => {
  expect(calculate('alert(1)+1')).toHaveProperty('problem');
});

test('refuses a sum too long to work out instantly, and takes the longest allowed', () => {
  const longest = '1'.repeat(MAX_SUM_LENGTH - 2) + '+1';
  expect(calculate(longest)).toEqual({ answer: '1'.repeat(MAX_SUM_LENGTH - 3) + '2' });
  expect(calculate('1' + longest)).toEqual({ problem: expect.stringContaining('too long') });
});
