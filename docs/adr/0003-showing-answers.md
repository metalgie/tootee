# 3. Answers are shown exactly up to 30 digits, and rounded ones have 15 and are marked ≈

**Date:** 2026-12-27. **Status:** accepted.

## Context

Inside tootee every answer is an exact fraction (see `0002-exact-fractions.md`). Showing one is
harder. 1 ÷ 3 never ends, and a long sum can end after hundreds of digits. Something has to be cut
off, and a person must never take a cut-off answer for an exact one.

## Decision

All of this lives in `src/math/show.ts`.

- **Exact when it ends and fits.** Up to 30 digits are written out in full, because two 15-digit
  whole numbers multiplied never need more. A 0 in front of the point is not counted.
- **Otherwise rounded to 15 digits,** counted from the first digit that is not 0, with a half going
  away from zero, as taught at school. It gets a ≈ in front: 1 ÷ 3 shows ≈0.333333333333333. 15 is
  what spreadsheets show, and far more than everyday sums need.
- **Very large and very small answers use a power of ten,** such as ≈3.33333333333333×10³⁹. This
  is for answers that do not fit in full, from 10¹⁵ up, where the zeros at the end would look like
  real digits, and below 0.000001, where zeros are hard to count. 10⁴⁰ shows 1×10⁴⁰, without ≈,
  because that is exact.
- **A minus is written −,** the real minus sign. Many screen readers skip the shorter `-` on the
  keyboard and would read −3 as 3.
- **Rounding is only for showing.** The rounded text never goes back into a sum. A sign pressed
  after an ordinary exact answer carries on from it. After a rounded one the ≈ goes along, and the
  math refuses it with a message.

## Consequences

- The ≈ is part of the answer's text, so no design can forget to show it.
- `(1÷3)×3` in two steps is refused for now, while 1÷3×3 in one sum is 1. Making the two-step way
  work needs the exact fraction kept next to the shown answer. That belongs with the buttons (issue 8).
- An answer pasted into a spreadsheet may have to be typed with a plain `-`. Copying the answer, which
  comes after version 1, can swap the sign.
- The two limits are the constants at the top of `show.ts`.
