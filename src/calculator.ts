// What each key does. Buttons and the keyboard both end up in `press`, so they cannot disagree.
import { calculate, isSign } from './math/calculate';

/** Every key that has a button. C starts over, and Backspace takes away the last character. */
// prettier-ignore
export const KEYS = [
  'C', 'Backspace', '÷',
  '7', '8', '9', '×',
  '4', '5', '6', '−',
  '1', '2', '3', '+',
  '0', '.', '=',
] as const;

/**
 * What is on the screen: the sum so far, and after = either its answer or what is wrong.
 *
 * After a rounded answer the sum goes on with a new line, which carries on from everything before
 * it. `showSum` turns that into what a person reads.
 */
export type Calculator = { sum: string; answer?: string; problem?: string };

export const START: Calculator = { sum: '' };

/** What a keyboard types, and the sign on the button that means the same. */
const SIGN_FOR: Record<string, string> = { '*': '×', '/': '÷', '-': '−' };

const withSigns = (text: string) => text.replace(/[*/-]/g, (typed) => SIGN_FOR[typed] ?? typed);

/**
 * The sum as a person reads it: with the signs of the buttons, and with brackets around what is
 * carried on from, as in (1÷3)×3. Only for showing. The sum itself stays as it was typed.
 */
export const showSum = (sum: string) =>
  withSigns(sum.split('\n').reduce((before, line) => `(${before})${line}`));

/** A message can name a typed sign, as in "*". Then it shows the same sign as the sum does. */
export const showProblem = (problem = '') => problem.replace(/"."/u, withSigns);

/** Gives the screen as it is after one key: a button, "Backspace", or a character typed. */
export function press(now: Calculator, key: string): Calculator {
  if (key === 'C') return START;
  if (key === '=') {
    // A new line with nothing on it yet carries nothing on, so it goes away.
    const sum = now.sum.replace(/\n\s*$/, '');
    return { sum, ...calculate(sum) };
  }
  // After an answer this goes back into the same sum, so a mistake seen late can still be fixed.
  // Cut into whole characters first, because JavaScript counts some, such as 😀, as two.
  if (key === 'Backspace') return { sum: [...now.sum].slice(0, -1).join('') };
  // After a problem the person carries on with the same sum.
  if (now.answer === undefined) return { sum: now.sum + key };
  // After an answer, a space says nothing yet: a sign or a number may follow.
  if (key.trim() === '') return now;
  if (!isSign(key)) return { sum: key };
  // A sign carries on from the answer: 1+1= and then −3 is 2−3. A rounded answer, or one with a power
  // of ten, cannot be typed as a number. Then the whole sum stays, so that 1÷3= and ×3= is exactly 1.
  const isPlainNumber = /^−?[\d.]+$/.test(now.answer);
  return { sum: (isPlainNumber ? now.answer : `${now.sum}\n`) + key };
}

/** Chinese and Japanese keyboards can type wide letters: ＋ is the same sign as +. */
export const toNarrow = (text: string) =>
  text.replace(/[！-～]/g, (wide) => String.fromCharCode(wide.charCodeAt(0) - 0xfee0));

/**
 * The keys to press for characters that arrive without key presses, such as from the symbol panel of
 * Windows. Each one counts as if its key was pressed, however many arrive at once.
 */
export const keysIn = (text: string) =>
  // In small letters, because a C in the middle would start over and leave only what comes after it.
  [...toNarrow(text).toLowerCase()];

/** Keys that type nothing, but that some browsers report as typed anyway. */
const NOT_TYPED = ['Enter', 'Escape', 'Backspace', 'Tab', 'Delete'];

/** What the digits and the point on the number pad become with Num Lock off. */
const PAD_WITHOUT_NUM_LOCK =
  /^(Insert|End|Home|Page(Up|Down)|Arrow(Up|Down|Left|Right)|Clear|Delete)$/;

type KeyPress = Pick<
  KeyboardEvent,
  'type' | 'key' | 'code' | 'ctrlKey' | 'altKey' | 'metaKey' | 'shiftKey'
>;

/**
 * What to give `press` for something that happened on the keyboard, or nothing if it is not for
 * tootee.
 *
 * Browsers report two things. `keydown` says that a key went down. `keypress` says that a character
 * was typed, in whatever way, such as Alt and a number on Windows. So characters come from
 * `keypress`, and keys that type nothing, such as Backspace, from `keydown`.
 */
export function keyFor(event: KeyPress): string | undefined {
  const { type, key, code, ctrlKey, altKey, metaKey, shiftKey } = event;
  // Browser shortcuts, such as Ctrl and + to zoom, stay the browser's.
  if (ctrlKey || metaKey) return undefined;

  if (type === 'keypress') {
    // Alt with a plain letter or digit is a shortcut too. Anything else with Alt was really typed:
    // that is how a Mac types characters such as ÷, and on some keyboards [.
    if (altKey && /^[a-z0-9]$/i.test(key)) return undefined;
    if (key === 'c') return 'C';
    // In many countries this key types a comma, but the person means the decimal point.
    if (code === 'NumpadDecimal' && key === ',') return '.';
    // The browser knows that something was typed, but not what.
    if (key === '' || key === 'Unidentified') return '?';
    // Every other character goes into the sum, even one tootee cannot read. Leaving it out would
    // join the digits around it: 1,5+2,5 would become 15+25. This way the math refuses it instead.
    return NOT_TYPED.includes(key) ? undefined : key;
  }

  // An accent key, such as ^ on many keyboards. The browser does not say which one it is.
  if (key === 'Dead') return '?';
  if (altKey) return undefined;
  // With Num Lock off, the number pad moves around the page instead of typing. In a calculator the
  // person means the digits, and without them 1+25 would become 1+.
  const pad = /^Numpad(\d|Decimal)$/.exec(code)?.[1];
  if (pad && PAD_WITHOUT_NUM_LOCK.test(key)) return pad === 'Decimal' ? '.' : pad;
  if (key === 'Enter') return '=';
  // Clear is on the number pad of a Mac.
  if (key === 'Escape' || key === 'Clear') return 'C';
  // There is no cursor to delete behind, so both do the same. With Shift, Delete means cut.
  return key === 'Backspace' || (key === 'Delete' && !shiftKey) ? 'Backspace' : undefined;
}
