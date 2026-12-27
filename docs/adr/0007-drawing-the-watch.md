# 7. The watch is drawn with CSS and SVG, once, and then only turned

**Date:** 2026-12-27. **Status:** accepted.

## Context

The owner picked the look: a watch with a steel case, a midnight-blue dial and a gold hand. It has to look
rich, but a key press must feel instant, the drawing must rest when nothing happens, and tootee must work
and look good on every device, also without a graphics chip.

The prototype drew the watch with WebGL, a way to give drawing programs to the graphics chip. That can do
the most, but not every device allows it, and the chip can take it away at any moment. Then the page needs
a second, simpler drawing, and that one has to be built, tested and kept up too. The text would also be a
picture with an invisible copy for screen readers and for copying.

## Decision

**The watch is ordinary page content: CSS gradients for metal and lacquer, SVG lines for the engraving, the
rings and the marks.** The browser draws it once. After that only three things turn: two layers of light and
the hand. The browser turns finished drawings by itself, also while the page is busy with a key.

- **The numbers are real text,** with gold as the colour of the letters. So they can be selected, copied and
  read aloud, and they are sharp at every size.
- **How large the texts are is calculated,** not measured on the page, because measuring makes the browser
  work out the page twice for each key. `src/fit.ts` knows how wide every character of the font is.
- **The font Jost is one of tootee's own files,** so it works offline. Its licence, the SIL Open Font
  License, is next to it in `public/fonts/`.
- **With less motion asked for, nothing moves by itself.** The hand is simply at its new place.
- **With high contrast, the system picks the colours.** The watch is then one circle with its hand.

An automatic accessibility check (axe) runs with the browser tests. It is the package
`@axe-core/playwright`, used only for testing and never part of the page. It cannot judge letters on a
picture, so another test compares the letters with every pixel behind them.

Time from a key press until its result is ready for the screen, in Chromium at 1280 by 800, with keys coming
while the hand goes around:

| this computer          | middle | middle, slowed down 4 times |
| ---------------------- | ------ | --------------------------- |
| with its graphics chip | 4 ms   | 9 ms                        |
| without one            | 11 ms  | 15 ms                       |

## Consequences

- There is no second drawing to keep, and nothing breaks when the graphics chip is not there.
- Light that moves over the metal in more complicated ways, or real depth, is not possible this way.
- **Another font means another table of widths** in `src/fit.ts`. The browser tests notice a wrong one,
  because a text then leaves its place.
- Very fine patterns belong in SVG lines. As a gradient, the brushed steel alone took the engine of Safari
  about half of its drawing time.
- In a brand-new browser the first second can stutter once, while the graphics chip gets ready. It does not
  happen on later visits.
