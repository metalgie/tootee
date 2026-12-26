// The one door into the math: a typed sum goes in, the exact answer or a plain-words problem comes
// out. The text is read piece by piece and never run as code.
import { add, parseNumber, toDecimalText } from './fraction';

export type Outcome = { answer: string } | { problem: string };

/** Far longer than any real sum, and still worked out in an instant. */
export const MAX_SUM_LENGTH = 1000;

/** Works out two numbers with a plus between them. Issue 4 adds the rest. */
export function calculate(sum: string): Outcome {
  if (sum.length > MAX_SUM_LENGTH) return { problem: 'That sum is too long.' };

  // Spaces around a number are fine. Inside one they are refused: 1 2 may be 12 or a forgotten +.
  const numbers = sum.split('+').map((text) => parseNumber(text.trim()));
  const [first, second] = numbers;
  // Anything unclear is refused: a guess could be a wrong answer.
  if (numbers.length !== 2 || !first || !second) {
    return { problem: 'Enter two numbers with a + between them, such as 0.1+0.2.' };
  }
  return { answer: toDecimalText(add(first, second)) };
}
