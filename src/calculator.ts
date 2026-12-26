// What each key does. Buttons and the keyboard both end up in `press`, so they cannot disagree.
import { calculate, isSign } from './math/calculate';

/** The buttons, in the order they are shown. C clears. */
export const KEYS = [...'789÷456×123−0.+C='];

/** What is on the screen: the sum so far, and after = either its answer or what is wrong. */
export type Calculator = { sum: string; answer?: string; problem?: string };

export const START: Calculator = { sum: '' };

/** Gives the screen as it is after one key: a button, "Backspace", or a character typed. */
export function press(now: Calculator, key: string): Calculator {
  if (key === 'C') return START;
  if (key === '=') return { sum: now.sum, ...calculate(now.sum) };
  // After an answer this goes back into the same sum, so a mistake seen late can still be fixed.
  // Cut into whole characters first, because JavaScript counts some, such as 😀, as two.
  if (key === 'Backspace') return { sum: [...now.sum].slice(0, -1).join('') };
  // After a problem the person carries on with the same sum.
  if (now.answer === undefined) return { sum: now.sum + key };
  // After an answer, a space says nothing yet: a sign or a number may follow.
  if (key.trim() === '') return now;
  // A sign carries on from the answer: 1+1= and then −3 is 2−3. Anything else starts a new sum. A
  // rounded answer keeps its ≈, which the math refuses: carrying on with it could give a wrong one.
  return { sum: (isSign(key) ? now.answer : '') + key };
}

/** Keys that type nothing, but that some browsers report as typed anyway. */
const NOT_TYPED = ['Enter', 'Escape', 'Backspace', 'Tab', 'Delete'];

type KeyPress = Pick<KeyboardEvent, 'type' | 'key' | 'code' | 'ctrlKey' | 'altKey' | 'metaKey'>;

/**
 * What to give `press` for something that happened on the keyboard, or nothing if it is not for
 * tootee.
 *
 * Browsers report two things. `keydown` says that a key went down. `keypress` says that a character
 * was typed, in whatever way, such as Alt and a number on Windows. So characters come from
 * `keypress`, and keys that type nothing, such as Backspace, from `keydown`.
 */
export function keyFor(event: KeyPress): string | undefined {
  const { type, key, code, ctrlKey, altKey, metaKey } = event;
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
  if (key === 'Enter') return '=';
  if (key === 'Escape') return 'C';
  return key === 'Backspace' ? key : undefined;
}
