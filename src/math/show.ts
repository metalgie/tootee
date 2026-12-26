// Writes an exact number the way people read it. The only place where anything is ever rounded, and
// a rounded number is always marked with ≈. The rules, and why: docs/adr/0003-showing-answers.md.
import type { Fraction } from './fraction';

/** An answer with at most this many digits is written out in full. */
const MOST_DIGITS = 30;
/** Any other answer is rounded to this many digits, counted from the first one that is not 0. */
const ROUNDED_DIGITS = 15;

/** For example "0.3", "−2", "≈0.333333333333333" or "1×10⁴⁰". */
export function showNumber({ top, bottom }: Fraction): string {
  // Everything below works without the minus. That also makes a half round away from zero.
  // − is the real minus sign. Many screen readers skip the shorter - and would say 3 for -3.
  const minus = top < 0n ? '−' : '';
  const size = { top: top < 0n ? -top : top, bottom };

  const exact = inFull(size);
  if (exact !== undefined) return minus + exact;
  const { text, isExact } = rounded(size);
  return (isExact ? '' : '≈') + minus + text;
}

/** All the digits, or nothing if there are too many, or they never end. */
function inFull({ top, bottom }: Fraction): string | undefined {
  const whole = top / bottom;
  // The 0 in front of a point is not counted as a digit.
  const decimals = MOST_DIGITS - (whole === 0n ? 0 : String(whole).length);
  if (decimals < 0) return undefined;
  // Move the point as far right as there is room for. If the division comes out whole, those are
  // all the digits. This is one division, so endless decimals cannot make it run on.
  const moved = top * 10n ** BigInt(decimals);
  if (moved % bottom !== 0n) return undefined;
  return withPoint(String(moved / bottom), decimals);
}

/** The first 15 digits, and whether that happens to be the exact number. */
function rounded(number: Fraction): { text: string; isExact: boolean } {
  let power = powerOfTen(number);
  // Move the point so that exactly 15 digits stand before it.
  const move = ROUNDED_DIGITS - 1 - power;
  const top = move > 0 ? number.top * 10n ** BigInt(move) : number.top;
  const bottom = move < 0 ? number.bottom * 10n ** BigInt(-move) : number.bottom;
  // Adding a half and then cutting off the rest rounds to the nearest, with a half going up.
  let digits = String((top * 2n + bottom) / (bottom * 2n));
  // 999…9 can round up to 1000…0, which has one digit more.
  if (digits.length > ROUNDED_DIGITS) {
    digits = digits.slice(0, -1);
    power += 1;
  }

  // Written out, a larger number would end in zeros that look like real digits, and in a smaller one
  // the zeros after the point are hard to count.
  const text =
    power >= -6 && power < ROUNDED_DIGITS
      ? withPoint(digits, ROUNDED_DIGITS - 1 - power)
      : `${withPoint(digits, ROUNDED_DIGITS - 1)}×10${raised(power)}`;
  return { text, isExact: top % bottom === 0n };
}

/** Which power of ten the first digit stands for: 2 for 345, 0 for 3.45, -2 for 0.0345. */
function powerOfTen({ top, bottom }: Fraction): number {
  // Comparing how long the two are gives the answer, or one too many.
  const guess = String(top).length - String(bottom).length;
  const isEnough =
    guess >= 0 ? top >= bottom * 10n ** BigInt(guess) : top * 10n ** BigInt(-guess) >= bottom;
  return isEnough ? guess : guess - 1;
}

/** Puts a point before the last `decimals` digits, and drops zeros at the end that say nothing. */
function withPoint(digits: string, decimals: number): string {
  const padded = digits.padStart(decimals + 1, '0');
  const whole = padded.slice(0, padded.length - decimals);
  const after = padded.slice(padded.length - decimals).replace(/0+$/, '');
  return after ? `${whole}.${after}` : whole;
}

/** Writes -40 as ⁻⁴⁰. */
function raised(power: number): string {
  return [...String(power)].map((c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.charAt(Number(c)))).join('');
}
