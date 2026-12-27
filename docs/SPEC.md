# tootee: the spec

<!-- What this file is for: the agreement on what tootee is. Everything built must trace back to it. -->

**Written:** 2026-12-27. **Status:** approved 2026-12-27.

## What it is

A free, beautiful calculator for anyone who needs to do math. It opens from a link, can be
installed, and works without internet.

## The problem it solves

Working sums out by hand is slow. Calculators already exist, so tootee has to earn its place by
being the most beautiful one people have used, while always being right.

## Who uses it

The public: anyone with a sum to do, comfortable opening a link or installing an app. The hope is
millions of people. The math runs on each person's own device, so more users need no extra server.

## Where it runs

- A web page hosted free by GitHub (GitHub Pages), installable from the browser.
- Works offline after the first visit.
- Windows is the first system it must work on. Phones, Mac and Linux follow.

## Version 1 does

- Adds, subtracts, multiplies and divides.
- Handles decimals and negative numbers exactly: 0.1 + 0.2 shows 0.3.
- Shows an answer exactly when it ends within 30 digits. Any other, such as 1 ÷ 3, is written with at
  most 15 digits, and marked ≈ if that rounds it, so that nobody takes it for exact. Why:
  `docs/adr/0003-showing-answers.md`.
- Explains problems such as dividing by zero in plain words.
- Takes input from on-screen buttons and from the keyboard.
- Keeps a history of past sums, still there after closing, until the person clears it. It holds the
  newest 1000. Why: `docs/adr/0006-storing-the-history.md`.
- Looks spectacular, in a grown-up way: a fine watch with a steel case, a midnight-blue dial and a gold
  hand that answers to every key. The owner chose it from real options. It stays readable, and calms
  down for people whose device asks for less motion. How it is drawn: `docs/adr/0007-drawing-the-watch.md`.
- Opens and works with the internet off, after the first visit.

## Not yet (explicitly out of version 1)

- Percentages and brackets
- One-click copy of the answer
- Graphs
- Algebra and calculus
- Unit conversion
- App stores and a downloadable Windows installer

**Never:** sign-in, accounts or syncing.

## Done looks like

- "I can open tootee on my Windows computer, turn the internet off, and do my everyday sums."
- "Every answer is right", proven by automatic tests that include the tricky decimal cases.
- "I can close tootee, open it again, and my history is still there until I clear it."

## Data

Only the history is stored, in the browser on the person's own device. tootee sends no sums,
history or usage information anywhere. GitHub, as the host, sees ordinary web page visits. There is
no backup: a lost history is acceptable, because sums can be redone.

## Integrations

None. GitHub hosts the code and the page.

## Money, licence, publishing

Free, with no ads or tracking. The code is public under the MIT licence, published as `metalgie`
with the email address hidden. Anyone may suggest a change; only the owner's side accepts it.
Releasing to the public page always needs the owner's word.

## Risks, in order

1. **Wrong answers.** Computers store many decimals slightly wrong. The walking skeleton proves
   exact math first.
2. **Looks that slow it down.** Heavy animation could make it lag on weaker devices. Key presses
   must always feel instant.
3. **Offline failing quietly.** Tested automatically with the network turned off.
4. **Nobody finding it.** Not solved in version 1.

## Open questions

- ~~Which design?~~ Answered on 2026-12-27: the owner picked the watch.
- Is anyone else already using the name "tootee"? To check before the first public release.
