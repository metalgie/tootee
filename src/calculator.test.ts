// What each key press does, tested without a page.
import { expect, test } from 'vitest';
import { calculate } from './math/calculate';
import { keyFor, press, START, type Calculator } from './calculator';

const pressAll = (keys: string, from: Calculator = START) =>
  [...keys].reduce((now, key) => press(now, key), from);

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
  // Browsers report a typed character as a keypress, and any other key as a keydown.
  type: key.length === 1 ? 'keypress' : 'keydown',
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

/** Types a whole text the way the page does: each key goes through `keyFor`, then `press`. */
const type = (text: string) =>
  [...text].reduce((now, character) => {
    const known = keyFor(key(character));
    return known === undefined ? now : press(now, known);
  }, START);

// Dropping a key joins the digits around it: 1,5+2,5 would become 15+25 and be answered with 40.
test.each(['1,5+2,5', '1,000+1', '1 2+3', '1+5-3', '2*3+1', '2x3+1', '6/2+1', '2^3+1', '50%+1'])(
  'typing %s is refused, never turned into another sum',
  (typed) => {
    expect(type(typed + '=')).toEqual({ sum: typed, problem: expect.any(String) });
  },
);

test('an accent key, which hides what it types, is refused too', () => {
  // On many keyboards ^ is such a key. Dropped, 2^3+1 would be answered as 23+1.
  expect(calculate(`2${keyFor(key('Dead'))}3+1`)).toHaveProperty('problem');
  expect(keyFor(key('Dead'))).toBeDefined();
});

test('a typed character that the browser cannot name is refused, never dropped', () => {
  for (const unknown of ['', 'Unidentified']) {
    expect(keyFor(key(unknown, { type: 'keypress' }))).toBe('?');
  }
});

test('one key press is never counted twice', () => {
  // Browsers report 1 as a keydown and a keypress, and most do the same for Enter.
  expect(keyFor(key('1', { type: 'keydown' }))).toBeUndefined();
  expect(keyFor(key('Enter', { type: 'keypress' }))).toBeUndefined();
});

test('spaces around the numbers are fine', () => {
  expect(type('0.1 + 0.2 =')).toEqual({ sum: '0.1 + 0.2 ', answer: '0.3' });
});

test('on a Mac, a character typed with the Option key goes into the sum', () => {
  // A Mac reports Option as Alt. Alt with a plain letter or a named key is a browser shortcut.
  // On a German Mac, [ is typed that way too. Lost, 2[3+1] would be answered as 23+1.
  for (const typed of ['÷', '[', ']', '|']) {
    expect(keyFor(key(typed, { altKey: true })), typed).toBe(typed);
  }
  expect(keyFor(key('Dead', { altKey: true }))).toBe('?');
  for (const shortcut of ['f', '1', 'Enter', 'Backspace', 'ArrowLeft']) {
    expect(keyFor(key(shortcut, { altKey: true })), shortcut).toBeUndefined();
  }
});

test('Backspace takes away the last character, also after an answer or a problem', () => {
  const back = (from: Calculator) => press(from, keyFor(key('Backspace')) ?? '');
  expect(back(type('15'))).toEqual({ sum: '1' });
  expect(back(type('0.1+0.3='))).toEqual({ sum: '0.1+0.' });
  expect(back(type('1-='))).toEqual({ sum: '1' });
  expect(back(START)).toEqual({ sum: '' });
});

test('other keys and browser shortcuts such as Ctrl and + are left alone', () => {
  for (const other of ['Tab', 'Shift', 'F5', 'ArrowLeft'])
    expect(keyFor(key(other))).toBeUndefined();
  expect(keyFor(key('+', { ctrlKey: true }))).toBeUndefined();
  expect(keyFor(key('c', { metaKey: true }))).toBeUndefined();
});
