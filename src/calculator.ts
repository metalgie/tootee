// What each key does. Buttons and the keyboard both end up in `press`, so they cannot disagree.
import { calculate } from './math/calculate';

/** The buttons, in the order they are shown. C clears. */
export const KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '+', 'C', '='] as const;
export type Key = (typeof KEYS)[number];

/** What is on the screen: the sum so far, and after = either its answer or what is wrong. */
export type Calculator = { sum: string; answer?: string; problem?: string };

export const START: Calculator = { sum: '' };

/** Gives the screen as it is after one key. */
export function press(now: Calculator, key: Key): Calculator {
  if (key === 'C') return START;
  if (key === '=') return { sum: now.sum, ...calculate(now.sum) };
  // After an answer a new sum starts. After a problem the person carries on with the same one.
  return { sum: (now.answer === undefined ? now.sum : '') + key };
}

type KeyPress = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'metaKey'>;

/** Which calculator key a keyboard key means, if any. */
export function keyFor({ key, code, ctrlKey, altKey, metaKey }: KeyPress): Key | undefined {
  // Browser shortcuts, such as Ctrl and + to zoom, stay the browser's.
  if (ctrlKey || altKey || metaKey) return undefined;
  if (key === 'Enter') return '=';
  if (key === 'Escape' || key === 'c') return 'C';
  // In many countries this key types a comma, but the person means the decimal point.
  if (code === 'NumpadDecimal' && key === ',') return '.';
  return KEYS.find((known) => known === key);
}
