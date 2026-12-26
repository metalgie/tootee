# 5. Whatever is typed or pasted goes into the sum, and nothing is dropped quietly

**Date:** 2026-12-27. **Status:** accepted.

## Context

If a character gets lost, the digits around it join: 1,5+2,5 becomes 15+25, and gets a perfectly
calculated answer to another sum. Key presses are only one way in. People also paste, dictate, use
the symbol panel of Windows (the Windows key and a full stop), or have Num Lock off without knowing.

## Decision

- **Pasted text is read**, as if it were typed. Ignoring it would be safe too, but copying a sum from
  a message is an everyday thing to do. What tootee cannot read goes in as well, so that the math
  refuses the sum and says why. A line break counts as a space.
- **After an answer, pasted text is a sum by itself.** Carrying on would turn a pasted -5+2 into
  2-5+2. Only a sign alone carries on, as when it is typed.
- **Raised digits are refused.** Copied as plain text, 2³ often becomes 23. The clipboard also has the
  looks of the text, which give that away.
- **Text that is too long leaves a …**, which the math refuses. Cut short, it would be another sum.
- **A text field that nobody sees receives the rest.** Browsers deliver characters without a key press
  only to a text field. On phones and tablets it is not selected, because the buttons are there and a
  keyboard could cover them.
- **The number pad types digits with Num Lock off too.** Moving around has no use in a calculator.
- **Delete does the same as Backspace,** because there is no cursor. If a person expected something
  else, it costs one character and not the whole sum. Escape starts over, as C does.

## Consequences

- With a button selected by Tab, the hidden field is not. Key presses and pasting still work then, but
  the symbol panel does not.
- Languages that put characters together from several keys, such as Japanese, can do so. What is being
  put together shows only once it is done.
- A comma is refused, because it means a decimal point in some countries and thousands in others.
