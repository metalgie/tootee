// What each key press does, tested without a page.
import { expect, test } from 'vitest';
import { keyFor, press, START, type Calculator, type Key } from './calculator';

const pressAll = (keys: string, from: Calculator = START) =>
  [...keys].reduce((now, key) => press(now, key as Key), from);

test('0.1 + 0.2 = shows 0.3', () => {
  expect(pressAll('0.1+0.2=')).toEqual({ sum: '0.1+0.2', answer: '0.3' });
});

test('a key after an answer starts a new sum', () => {
  expect(pressAll('1+1=5')).toEqual({ sum: '5' });
});

test('= again after an answer changes nothing', () => {
  expect(pressAll('1+1==')).toEqual({ sum: '1+1', answer: '2' });
});

test('an unfinished sum is kept, with a message, and can be carried on', () => {
  const stuck = pressAll('1+=');
  expect(stuck).toEqual({ sum: '1+', problem: expect.any(String) });
  expect(pressAll('2=', stuck)).toEqual({ sum: '1+2', answer: '3' });
});

test('C clears everything', () => {
  expect(pressAll('1+1=C')).toEqual(START);
});

const key = (key: string, more = {}) => ({
  key,
  code: '',
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...more,
});

test('the keyboard maps to the same keys as the buttons', () => {
  expect(['7', '.', '+', '=', 'Enter', 'Escape', 'c'].map((k) => keyFor(key(k)))).toEqual([
    '7',
    '.',
    '+',
    '=',
    '=',
    'C',
    'C',
  ]);
});

test('the point on the number pad is a point, even where it types a comma', () => {
  expect(keyFor(key(',', { code: 'NumpadDecimal' }))).toBe('.');
});

test('other keys and browser shortcuts such as Ctrl and + are left alone', () => {
  expect(keyFor(key('a'))).toBeUndefined();
  expect(keyFor(key('Tab'))).toBeUndefined();
  expect(keyFor(key('+', { ctrlKey: true }))).toBeUndefined();
  expect(keyFor(key('c', { metaKey: true }))).toBeUndefined();
});
