# 5. Whatever is typed goes into the sum, and pasted text is refused when in doubt

**Date:** 2026-12-27. **Status:** accepted.

## Context

If a character gets lost, the digits around it join: 1,5+2,5 becomes 15+25, and gets a perfectly
calculated answer to another sum. Key presses are only one way in. People also paste, dictate, use
the symbol panel of Windows (the Windows key and a full stop), or have Num Lock off without knowing.

Copied text loses more than characters. As plain text, 2³ often becomes 23, a price of 12 with small
raised cents becomes 1299, and a sign that is a picture disappears.

## Decision

Typing:

- **Characters without a key press count one by one, as if their keys were pressed.** Browsers hand
  them only to a text field, so there is one that nobody sees. On phones and tablets it is not
  selected, because the buttons are there and a keyboard could cover them.
- **The number pad types digits with Num Lock off too.** Moving around has no use in a calculator.
- **Delete does the same as Backspace,** because there is no cursor. If a person expected something
  else, it costs one character and not the whole sum. Escape starts over, as C does.
- **Enter means = as soon as something is typed or clicked,** also when Tab was on a button before.

Pasting:

- **Pasted text is read.** Ignoring it would be safest, but then people would type long numbers by
  hand, and make mistakes there.
- **It is refused if something can have got lost:** when the looks change inside it or a picture comes
  with it, which the clipboard tells as HTML or RTF, or when it has several lines or cells. tootee has
  a list of what may stand around a text, and refuses anything else, because a list of what may not
  would never be complete. That also refuses harmless text, such as a sum with one bold number. Typing
  it costs a moment, and a wrong answer costs more. What was refused leaves a … in the sum, which the
  math cannot read, so nothing can be answered by accident.
- **It never makes one number out of two.** 12 and a pasted 10+2 stay apart, and the math says that a
  sign is missing.
- **It is never worked out by itself,** also when it ends in =. The person sees first what was read.
- **After an answer it is a sum of its own.** Carrying on would turn a pasted -5+2 into 2-5+2.

Copying: the answer can only be selected as a whole. A double-click on ≈0.333333333333333 would leave
out the ≈, and the rounded number could be pasted as if it were exact.

## Consequences

- **What the clipboard does not tell, tootee cannot know.** A PDF in a browser, or pasting as plain
  text, hands over 10³ as 103 and nothing else. Browsers also leave out a minus that a page draws right
  before a number instead of writing it. The person can see that in the sum before pressing =.
- A point is always the decimal point. A comma is refused, because it means a decimal point in some
  countries and thousands in others.
- Right after Tab has reached a button, the symbol panel has nowhere to put its characters. Key
  presses and pasting work.
- Languages that put characters together from several keys, such as Japanese, can do so. What is being
  put together shows only once it is done.
- The keyboard has no × and ÷, so people type `*` and `/`. The screen shows the signs of the buttons
  instead, and so does a copied sum. The sum itself, and what is stored, stays as it was typed.
- What is copied from the dial is plain text, without its large letters. A sum copied together with its
  answer reads `3×5 = 15`, because 3×515 would be another sum. Pasted back, it is refused.
