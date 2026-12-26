// The one door into the math: a typed sum goes in, the answer or a plain-words problem comes out.
// The text is read piece by piece and never run as code. Every step is exact. Only the finished
// answer is ever rounded, and only for showing it.
import { add, divide, multiply, negate, parseNumber, ZERO, type Fraction } from './fraction';
import { showNumber } from './show';

export type Outcome = { answer: string } | { problem: string };

/** Far longer than any real sum, and still worked out in an instant. */
export const MAX_SUM_LENGTH = 1000;

/** Every way of typing each sign, and what it means. */
const SIGNS = new Map([
  ['+', '+'],
  ['-', '-'],
  ['−', '-'],
  ['*', '×'],
  ['×', '×'],
  ['/', '÷'],
  ['÷', '÷'],
]);

const UNFINISHED = 'The sum is not finished: it needs a number at the end.';

export const isSign = (text: string) => SIGNS.has(text);

/**
 * Works out a whole sum: × and ÷ before + and -, and otherwise from left to right.
 *
 * A sum can have several lines. Each new line starts with a sign and carries on from the exact
 * answer of everything before it: 1+2 and ×3 on the next line is 9.
 */
export function calculate(sum: string): Outcome {
  if (sum.length > MAX_SUM_LENGTH) return { problem: 'That sum is too long.' };

  // Cut the text into numbers and single characters. Spaces only separate: a number stops at one.
  const pieces = sum.match(/[\d.]+|\n|[^\d.\s]/gu) ?? [];
  if (pieces.length === 0) return { problem: 'Enter a sum first, such as 2+3.' };

  // As on paper, a sum is a row of products to add up: 1+2×3 is 1 and 2×3. `total` holds the
  // finished products, and `product` the one being worked on, which a × or ÷ can still change.
  let total = ZERO;
  let product = ZERO;
  // The sign waiting for its number. The first number is added to nothing.
  let sign: string | undefined = '+';
  let isNegative = false;

  // Anything unclear is refused: a guess could be a wrong answer.
  for (const piece of pieces) {
    if (piece === '\n') {
      // The line before must be a whole sum by itself.
      if (sign !== undefined) return { problem: UNFINISHED };
      // Its answer becomes the product being worked on, so that a × or ÷ now changes all of it.
      product = add(total, product);
      total = ZERO;
      continue;
    }

    const newSign = SIGNS.get(piece);
    if (newSign !== undefined) {
      if (sign === undefined) {
        sign = newSign;
      } else if (newSign !== '-') {
        return { problem: `The "${piece}" needs a number before it.` };
      } else if (isNegative) {
        return { problem: 'There are too many minus signs in a row.' };
      } else {
        // A minus where a number should start belongs to that number: 5×-2, or -5+2.
        isNegative = true;
      }
      continue;
    }

    // Only a rounded answer has this sign. Using it as if it were exact could give a wrong answer.
    if (piece === '≈') {
      return {
        problem: 'A rounded answer cannot be used in a sum. Press C and type the whole sum.',
      };
    }
    if (!/^[\d.]/.test(piece)) return { problem: `tootee cannot read "${piece}" in a sum.` };
    const size = parseNumber(piece);
    if (!size) return { problem: 'A number has a point too many, or a point without digits.' };
    // 1 2 may be 12, or a forgotten sign.
    if (sign === undefined) return { problem: 'A sign is missing between two numbers.' };

    const number = isNegative ? negate(size) : size;
    if (sign === '×') {
      product = multiply(product, number);
    } else if (sign === '÷') {
      const divided: Fraction | undefined = divide(product, number);
      if (!divided) return { problem: 'Dividing by zero has no answer.' };
      product = divided;
    } else {
      // A + or - means that the product before it is finished, and a new one starts.
      total = add(total, product);
      product = sign === '-' ? negate(number) : number;
    }
    sign = undefined;
    isNegative = false;
  }

  if (sign !== undefined) return { problem: UNFINISHED };
  return { answer: showNumber(add(total, product)) };
}
