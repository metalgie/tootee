# 4. After a rounded answer, the whole sum is carried on

**Date:** 2026-12-27. **Status:** accepted.

## Context

People press 1 ÷ 3 = and then × 3 =, and expect 1. The screen shows ≈0.333333333333333, and that times
3 is not 1. The exact value has to be kept somewhere, also after closing tootee, and the person has
to see what is being worked out. The × must count for the whole answer: 1 + 2 = and then × 3 is 9.
Three ways were weighed:

- **Put brackets into the sum**, as in (1÷3)×3. Then the math has to read brackets, which version 1
  leaves out, and everything that can go wrong with typed ones comes along.
- **Keep the exact fraction next to the sum.** The screen would say ≈0.333333333333333×3 = 1, which
  looks wrong, and two things would have to be saved that must always agree.
- **Keep the sum, and go on with a new line.** The text is all there is to keep.

## Decision

A sum can have several lines. Each new one starts with a sign and carries on from the exact answer of
everything before it. `calculate.ts` works that out, and `showSum` in `calculator.ts` shows it as
(1÷3)×3. The brackets are only for reading.

An exact answer that can be typed, such as 3, is still simply put in front: 3×3. That is just as
exact, and shorter to read. Only a rounded answer, or one with a power of ten, needs the lines.

Backspace on the sign leaves (1÷3), so that a wrong sign can be swapped without changing what it
counts for. Once more removes the brackets and opens the first sum again.

## Consequences

- What is saved is still one text. A sum saved by an older version has one line and opens as before.
- Carrying on from rounded answers again and again makes the sum longer, until the maximum length
  refuses it with a message.
- If typed brackets come after version 1, they can replace the lines.
