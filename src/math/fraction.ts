// Exact numbers. A computer's ordinary numbers store 0.1 slightly wrong, so 0.1 + 0.2 comes out as
// 0.30000000000000004. Here every number is a fraction of two whole numbers instead: 0.1 is 1/10.
// Whole numbers of any size are exact in JavaScript when they are a `bigint` (written 10n, not 10).
// Why this way: docs/adr/0002-exact-fractions.md.

/** The number `top / bottom`. `bottom` is always more than zero, so a minus is always in `top`. */
export type Fraction = { readonly top: bigint; readonly bottom: bigint };

export const ZERO: Fraction = { top: 0n, bottom: 1n };

/** Reads plain digits with at most one point, such as "12", "0.1" or ".5". Refuses the rest. */
export function parseNumber(text: string): Fraction | undefined {
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) return undefined;
  const [whole = '', decimals = ''] = text.split('.');
  // "1.25" has two decimals, so it is 125 hundredths: 125 / 100.
  return { top: BigInt(whole + decimals), bottom: 10n ** BigInt(decimals.length) };
}

/** Adds the way people learn it at school: give both the same bottom, then add the tops. */
export function add(a: Fraction, b: Fraction): Fraction {
  return { top: a.top * b.bottom + b.top * a.bottom, bottom: a.bottom * b.bottom };
}

/** Turns 5 into -5 and back. Subtracting is adding the negative: 7 - 5 is 7 + -5. */
export function negate({ top, bottom }: Fraction): Fraction {
  return { top: -top, bottom };
}

/** Top times top, and bottom times bottom. */
export function multiply(a: Fraction, b: Fraction): Fraction {
  return { top: a.top * b.top, bottom: a.bottom * b.bottom };
}

/** Multiplies by `b` upside down. Nothing comes back if `b` is zero: that has no answer. */
export function divide(a: Fraction, b: Fraction): Fraction | undefined {
  if (b.top === 0n) return undefined;
  const upsideDown = { top: b.bottom, bottom: b.top };
  // The bottom must stay more than zero, so a minus moves up: 1/-2 is the same as -1/2.
  return multiply(a, b.top > 0n ? upsideDown : { top: -b.bottom, bottom: -b.top });
}
