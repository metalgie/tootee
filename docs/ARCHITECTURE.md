# Architecture

The map of tootee: what each piece is and what it may do. Rewritten as the code changes, never
appended to.

## The pieces

- **`index.html`** is the empty page the browser opens. It is dark from its first moment, so that nothing
  flashes white. **`src/main.ts`** puts the app on it, and
  does nothing else.
- **`src/App.svelte`** is what people see. It passes each click and key press on, and shows the
  result. It works nothing out itself. How the buttons look and what a screen reader calls them is
  here, and what they do is in `calculator.ts`. Whatever the design, two things must stay true: the
  buttons never move, so that a second click cannot hit the wrong one, and no part of an answer is
  ever hidden. On a touch screen it follows each finger itself, because browsers lose taps that
  overlap. Characters that arrive without a key press come in through a text field that nobody sees.
  It also moves the hand and the buttons when a key is pressed, after the new text is there.
- **`src/Dial.svelte`** draws the watch behind the texts. It is only a picture, and knows nothing about
  sums: `docs/adr/0007-drawing-the-watch.md`.
- **`src/Install.svelte`** is the quiet Install button. It is there only while the browser offers
  installing, in an empty corner, so it moves nothing.
- **`src/fit.ts`** works out how large the texts on the dial are and where they go. It knows how wide each
  character of the font is, so another font needs new numbers there.
- **`src/page.css`** holds what is true for the whole page: the font, the colours and the
  spacing it starts from.
- **`src/calculator.ts`** decides what each key does. Buttons and the keyboard share it. A typed
  character it does not know still goes into the sum, so that the math refuses it: dropping it would
  quietly make a different sum. A sign pressed after an answer carries on from that answer. After a
  rounded one, the whole sum stays and goes on with a new line, so nothing rounded is ever used:
  `docs/adr/0004-carrying-on.md`.
- **`src/paste.ts`** decides what pasted text does. It is stricter than typing, because text can lose
  something on its way through the clipboard: `docs/adr/0005-typing-and-pasting.md`.
- **`src/math/`** works out answers. `calculate.ts` is its only door: text in, the answer or a
  plain-words problem out. It reads the sum and works it out in the right order. `fraction.ts` holds
  the exact numbers. `show.ts` writes the finished answer in digits, and is the only place that may
  round. Nothing here knows about the page.
- **`src/history.ts`** remembers the finished sums, and is the only code that touches the browser's
  storage. How the list looks, and the question before clearing it, are in `App.svelte`.
- **`src/app-info.ts`** holds facts more than one place needs, such as the name.
- **`public/`** holds files copied as they are: the font with its licence, and the icons.
- **`scripts/draw-icons.ts`** draws the icons, except `favicon.svg`, which is a simpler drawing for the
  tab of a browser. Run it by hand after changing the icon.
- **`tests/`** holds the browser tests. Tests of one file sit next to that file in `src/`.
  `src/math/random-sums.test.ts` checks thousands of random sums by a different method.
  `tests/watch.test.ts` checks the look: that every text fits and can be read, how long a key takes, and
  the automatic accessibility check. `tests/install.test.ts` asks the browser itself whether tootee can be
  installed. `tests/update.test.ts` replaces an old version with a new one, also one that breaks off halfway.

## How it moves

A key press goes `App.svelte` → `calculator.ts` → `math/calculate.ts`, and the answer comes back the
same way. Pasted text goes `App.svelte` → `paste.ts`, and waits there for the =. After a finished
sum, `App.svelte` asks `history.ts` to remember it. Picking a past sum puts it back on the screen as if
it was just finished. When another tootee window changes the history, the browser tells this one, which
then reads it again.

Vite turns `src/` into plain files in `dist/`. The browser loads those, and everything after that
happens on the person's device. There is no server of ours.

## How it works offline

`vite-plugin-pwa`, set up in `vite.config.ts`, adds two things. The manifest is a note that tells the
browser how to install tootee: its name, its icons and its colours. The service worker is a small script the
browser keeps. On the first visit it stores a copy of every file that tootee needs, and later visits open
that copy. Only the largest icons are left out, because just a browser that is installing asks for those.

A new version is fetched in the background, as a whole or not at all. It takes over once every tootee window
has been closed, so an open window never changes. Why: `docs/adr/0008-installing-and-updating.md`.

## Where data lives

The finished sums are in the browser's `localStorage`, on the person's device, the newest 1000. Each has
a name of its own that starts with `tootee:sum:`. Earlier versions kept one, under `tootee:last-sum`, and
that is still read. Only the sums are stored, and their answers are worked out again on opening. A
damaged sum is left out. With blocked or full storage tootee works as usual, and says that it could not
keep every sum. Why: `docs/adr/0006-storing-the-history.md`.

## Where the rules are

- No running typed input as code, and no raw HTML: `eslint.config.js`.
- Checks on every change: `.github/workflows/ci.yml`.
- Why these tools: `docs/adr/0001-the-stack.md`. Why exact fractions:
  `docs/adr/0002-exact-fractions.md`. How answers are shown: `docs/adr/0003-showing-answers.md`. How a
  sum goes on after an answer: `docs/adr/0004-carrying-on.md`. What typing and pasting do:
  `docs/adr/0005-typing-and-pasting.md`. How the history is
  stored: `docs/adr/0006-storing-the-history.md`. How the watch is drawn:
  `docs/adr/0007-drawing-the-watch.md`. How it is installed and updated:
  `docs/adr/0008-installing-and-updating.md`.
