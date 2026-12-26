# 2. Numbers are exact fractions, written by hand on BigInt

**Date:** 2026-12-27. **Status:** accepted.

## Context

Wrong answers are the project's biggest risk. Ordinary computer numbers store 0.1 slightly wrong,
so 0.1 + 0.2 shows 0.30000000000000004. Version 1 needs adding, subtracting, multiplying, dividing
and negative numbers. Three ways were weighed:

- **decimal.js 10.6.0** rounds every step, adding included, to 20 digits unless told otherwise. A
  long sum would be silently wrong, and any setting only moves the limit.
- **big.js 7.0.1** adds, subtracts and multiplies exactly, but rounds each division. So
  1 ÷ 3 × 3 would show 0.99999… instead of 1.
- **Fractions of two whole numbers**, on `BigInt`, which is built into every current browser and
  has no size limit. 1 ÷ 3 is kept as 1/3, so all four operations are exact.

## Decision

Every number is a fraction, `top / bottom`, in `src/math/fraction.ts`. Rounding can only ever
happen when an answer is written out in digits, never inside a sum. Each operation is one line of
school math, so the code is small enough to check by eye, and no outside code touches an answer.

## Consequences

- Subtracting, multiplying and dividing are one line each to add (issue 4). Working out × before +
  is a separate job, in `calculate.ts`.
- `toDecimalText` today handles only answers that end and are not negative, because adding can make
  no others. Issue 4 must teach it negative numbers, and a digit limit for endless answers such as
  1 ÷ 3, before it adds subtraction and division.
- Fractions grow with the length of the sum, so a sum has a maximum length. If long sums become
  slow, fractions can be simplified after each step.
- Roots and powers with a fraction in them are not fractions. If they are ever wanted, revisit this.
