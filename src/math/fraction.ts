// Exact numbers. A computer's ordinary numbers store 0.1 slightly wrong, so 0.1 + 0.2 comes out as
// 0.30000000000000004. Here every number is a fraction of two whole numbers instead: 0.1 is 1/10.
// Whole numbers of any size are exact in JavaScript when they are a `bigint` (written 10n, not 10).
// Why this way: docs/adr/0002-exact-fractions.md.

/** The number `top / bottom`. `bottom` is always more than zero. */
export type Fraction = { readonly top: bigint; readonly bottom: bigint };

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

/**
 * Writes the number out in digits, by long division as on paper.
 *
 * Only for numbers that are not negative and whose decimals end. Adding typed numbers can make no
 * others. Subtraction and division can (1/3 never ends), so issue 4 must extend this first.
 */
export function toDecimalText({ top, bottom }: Fraction): string {
  let decimals = '';
  let rest = top % bottom;
  while (rest > 0n) {
    rest *= 10n;
    decimals += rest / bottom;
    rest %= bottom;
  }
  const whole = String(top / bottom);
  return decimals ? `${whole}.${decimals}` : whole;
}
