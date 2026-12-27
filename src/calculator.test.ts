// What each key press does, tested without a page.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { calculate } from './math/calculate';
import {
  keyFor,
  KEYS,
  keysIn,
  press,
  showProblem,
  showSum,
  START,
  type Calculator,
} from './calculator';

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

test('there is a button for every sign, and the math reads each of them', () => {
  for (const [sign, answer] of [
    ['+', '8'],
    ['−', '4'],
    ['×', '12'],
    ['÷', '3'],
  ] as const) {
    expect(KEYS).toContain(sign);
    expect(pressAll(`6${sign}2=`)).toEqual({ sum: `6${sign}2`, answer });
  }
});

// Every calculator does this. Starting a new sum instead would answer 1+1= −3= with -3.
test('a sign after an answer carries on from that answer', () => {
  expect(pressAll('1+1=−3=')).toEqual({ sum: '2−3', answer: '−1' });
  expect(pressAll('2-5=×2=')).toEqual({ sum: '−3×2', answer: '−6' });
  expect(pressAll('1+1=*4=')).toEqual({ sum: '2*4', answer: '8' });
  expect(pressAll('5+7.5=×2=')).toEqual({ sum: '12.5×2', answer: '25' });
  expect(pressAll('1+1= - 3=')).toEqual({ sum: '2- 3', answer: '−1' });
});

test('a sign after a rounded answer carries on from the exact one', () => {
  // 0.333333333333333×3 is not 1.
  const done = pressAll('1÷3=×3=');
  expect(done).toEqual({ sum: '1÷3\n×3', answer: '1' });
  expect(showSum(done.sum)).toBe('(1÷3)×3');
  // 1×10⁴⁰ is exact, but it is not something that can be typed.
  expect(pressAll(`1${'0'.repeat(40)}=÷1${'0'.repeat(39)}=`)).toHaveProperty('answer', '10');
  // The rounded text itself can still not be used.
  expect(pressAll('≈0.3×3=')).toHaveProperty('problem');
});

test('carrying on works with the whole answer, not only with its last number', () => {
  expect(pressAll('1+2=×3=')).toEqual({ sum: '3×3', answer: '9' });
  expect(pressAll('1+1÷3=×3=')).toHaveProperty('answer', '4');
  expect(pressAll('1÷3=+1=×3=')).toHaveProperty('answer', '4');
});

test('the sum on the screen shows with brackets what was carried on', () => {
  expect(showSum('')).toBe('');
  expect(showSum('1+2×3')).toBe('1+2×3');
  expect(showSum('1÷3\n+1\n×')).toBe('((1÷3)+1)×');
});

test('the screen shows the signs of the buttons, whichever key typed them', () => {
  const typed = pressAll('5*-2/3-1=');
  expect(showSum(typed.sum)).toBe('5×−2÷3−1');
  // What is stored stays as it was typed, and what is shown means the same sum.
  expect(typed.sum).toBe('5*-2/3-1');
  expect(pressAll(`${showSum(typed.sum)}=`).answer).toBe(typed.answer);
  // A message about a sign shows the same sign as the sum above it.
  expect(showProblem(pressAll('*2=').problem)).toBe('The "×" needs a number before it.');
  expect(showProblem(pressAll('/2=').problem)).toBe('The "÷" needs a number before it.');
  expect(showProblem(pressAll('2x3=').problem)).toBe('tootee cannot read "x" in a sum.');
  expect(showProblem(undefined)).toBe('');
});

test('a wrong sign after a rounded answer can be swapped, and still counts for all of it', () => {
  const back = (from: Calculator) => press(from, 'Backspace');
  const swapped = back(pressAll('1+1÷3=×'));
  expect(showSum(swapped.sum)).toBe('(1+1÷3)');
  // Without the brackets this would be 1+1÷3÷2.
  expect(pressAll('÷2=', swapped)).toHaveProperty('answer', '≈0.666666666666667');
  // A number after it is refused: it would need a sign.
  expect(pressAll('5=', swapped)).toHaveProperty('problem');
  // One more step back opens the first sum again.
  expect(back(swapped)).toEqual({ sum: '1+1÷3' });
  expect(pressAll('=', swapped)).toEqual({ sum: '1+1÷3', answer: '≈1.33333333333333' });
  expect(pressAll('=×3=', swapped)).toEqual({ sum: '1+1÷3\n×3', answer: '4' });
  // A space typed in between says nothing, and must not leave an empty pair of brackets.
  expect(pressAll(' =×3=', swapped)).toEqual({ sum: '1+1÷3\n×3', answer: '4' });
});

test('random steps, each followed by =, are worked out exactly from left to right', async () => {
  const step = fc.record({
    sign: fc.constantFrom('+', '−', '×', '÷'),
    number: fc.integer({ min: 1, max: 99 }),
  });
  await fc.assert(
    fc.property(fc.nat({ max: 99 }), fc.array(step, { maxLength: 12 }), (start, steps) => {
      let top = BigInt(start);
      let bottom = 1n;
      let now = pressAll(`${start}=`);
      for (const { sign, number } of steps) {
        const n = BigInt(number);
        if (sign === '+') top += n * bottom;
        if (sign === '−') top -= n * bottom;
        if (sign === '×') top *= n;
        if (sign === '÷') bottom *= n;
        now = pressAll(`${sign}${number}=`, now);
      }
      expect({ answer: now.answer }).toEqual(calculate(`${top}÷${bottom}`));
    }),
  );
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
  shiftKey: false,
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
test.each(['1,5+2,5', '1,000+1', '1 2+3', '2x3+1', '2^3+1', '50%+1', '2(3+1)'])(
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

test('a character that JavaScript counts as two, or a key that types two, is not dropped', () => {
  // Lost, 2😀3 would be answered as 23.
  for (const typed of ['😀', '𝟙', 'لا', 'Lj']) {
    expect(keyFor(key(typed, { type: 'keypress' })), typed).toBe(typed);
    expect(calculate(`2${typed}3`)).toHaveProperty('problem');
  }
});

test('one key press is never counted twice', () => {
  // Browsers report 1 as a keydown and a keypress, and most do the same for Enter.
  expect(keyFor(key('1', { type: 'keydown' }))).toBeUndefined();
  for (const named of ['Enter', 'Escape', 'Backspace', 'Tab']) {
    expect(keyFor(key(named, { type: 'keypress' })), named).toBeUndefined();
  }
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
  // JavaScript counts 😀 as two characters. Half of one must not stay behind.
  expect(back(pressAll('2😀'))).toEqual({ sum: '2' });
});

test('Delete takes away the last character too, and Clear on a Mac starts over', () => {
  expect(keyFor(key('Delete'))).toBe('Backspace');
  expect(keyFor(key('Clear', { code: 'NumLock' }))).toBe('C');
  // With Shift it is an old shortcut for cutting.
  expect(keyFor(key('Delete', { shiftKey: true }))).toBeUndefined();
});

// Lost, 1+25 would be answered as 1+ and whatever was typed on the other keys.
test('the number pad types numbers with Num Lock off too', () => {
  const pad = {
    Numpad0: ['Insert', '0'],
    Numpad1: ['End', '1'],
    Numpad2: ['ArrowDown', '2'],
    Numpad3: ['PageDown', '3'],
    Numpad4: ['ArrowLeft', '4'],
    Numpad5: ['Clear', '5'],
    Numpad6: ['ArrowRight', '6'],
    Numpad7: ['Home', '7'],
    Numpad8: ['ArrowUp', '8'],
    Numpad9: ['PageUp', '9'],
    NumpadDecimal: ['Delete', '.'],
  };
  for (const [code, [moves = '', types]] of Object.entries(pad)) {
    expect(keyFor(key(moves, { code })), code).toBe(types);
    // Alt and a number types a character by its number. Those digits are not for the sum.
    expect(keyFor(key(moves, { code, altKey: true })), code).toBeUndefined();
    // With Num Lock on, the digit itself comes as a typed character, and must not count twice.
    expect(keyFor(key(types ?? '', { code, type: 'keydown' })), code).toBeUndefined();
  }
  // The same keys elsewhere on the keyboard are not digits.
  expect(keyFor(key('Home', { code: 'Home' }))).toBeUndefined();
});

// The symbol panel of Windows, dictation and Japanese keyboards hand over text, not key presses.
describe('characters that arrive without a key press', () => {
  const pressEach = (now: Calculator, text: string) => keysIn(text).reduce(press, now);

  test('count the same as their keys, however many arrive at once', async () => {
    // As a sum by itself, −5 would be the answer.
    expect(pressEach(pressAll('1+2='), '−５=')).toEqual({ sum: '3−5', answer: '−2' });
    // Without the space it would be 5÷05, and that is 1.
    expect(pressEach(pressEach(pressAll('5÷0='), ' '), '5=')).toHaveProperty('problem');

    const pieces = fc.array(fc.string({ unit: fc.constantFrom(...'0123456789.+-×÷≈,= ') }));
    await fc.assert(
      fc.property(pieces, (pieces) => {
        const now = pieces.reduce((now, piece) => pressEach(now, piece), START);
        expect(now).toEqual(pressAll(pieces.join('')));
      }),
    );
  });

  test('never start over halfway, as the key C does', () => {
    // Otherwise 2 would be the answer.
    expect(pressEach(START, '5+C2=')).toHaveProperty('problem');
  });
});

test('other keys and browser shortcuts such as Ctrl and + are left alone', () => {
  for (const other of ['Tab', 'Shift', 'F5', 'ArrowLeft'])
    expect(keyFor(key(other))).toBeUndefined();
  expect(keyFor(key('+', { ctrlKey: true }))).toBeUndefined();
  expect(keyFor(key('c', { metaKey: true }))).toBeUndefined();
});
