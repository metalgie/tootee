// What each key does. Buttons and the keyboard both end up in `press`, so they cannot disagree.
import { calculate, isSign, MAX_SUM_LENGTH } from './math/calculate';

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

/** The sum as a person reads it, with brackets around what is carried on from: (1÷3)×3. */
export const showSum = (sum: string) =>
  sum.split('\n').reduce((before, line) => `(${before})${line}`);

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

/** Stands for text that was left out. The math cannot read it, so no answer can come of the rest. */
const LEFT_OUT = '…';

/** Raised or lowered text. As plain text 2³ often becomes 23, which is another number. */
const RAISED = /<(sup|sub|math)\b|vertical-align:\s*(super|sub)/i;

/**
 * Gives the screen as it is after text that arrives all at once: pasted, dictated, or picked from
 * the symbol panel of Windows. `html` is the same text with its looks, if there is any.
 *
 * It goes in as if it were typed, with everything tootee cannot read, so that the math refuses it.
 */
export function insert(now: Calculator, text: string, html = ''): Calculator {
  const before = now.answer === undefined ? now.sum : '';
  if (text.length > MAX_SUM_LENGTH) {
    return { sum: before + LEFT_OUT, problem: 'That text is too long for a sum.' };
  }
  if (RAISED.test(html)) {
    return {
      sum: before + LEFT_OUT,
      problem: 'tootee cannot read raised or lowered text. Type the sum instead.',
    };
  }

  const plain = text
    // Chinese and Japanese keyboards can type wide letters: ＋ is the same sign as +.
    .replace(/[！-～]/g, (wide) => String.fromCharCode(wide.charCodeAt(0) - 0xfee0))
    // A line break in someone else's text is only a space. In a sum it would carry something on.
    .replace(/\s+/g, ' ');
  // As when typed, = at the end works the sum out. Anywhere else the math refuses it.
  const written = plain.replace(/= ?$/, '');

  let next = now;
  if (written.trim() === '') {
    // After an answer or a problem, spaces say nothing. In a sum they do: 1 2 is not 12.
    if (written && !now.answer && !now.problem) next = { sum: now.sum + written };
  } else if (now.answer !== undefined && isSign(written.trim())) {
    next = press(now, written.trim());
  } else {
    // After an answer this is a sum by itself: carrying on with -5+2 would answer another one.
    next = { sum: before + written };
  }
  return written === plain ? next : press(next, '=');
}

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
