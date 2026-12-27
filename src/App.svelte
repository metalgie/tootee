<!-- The whole page: the sum and its answer, the buttons and the history. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { APP_NAME } from './app-info';
  import {
    keyFor,
    KEYS,
    keysIn,
    press,
    showProblem,
    showSum,
    START,
    type Calculator,
  } from './calculator';
  import { paste } from './paste';
  import { addSum, clearHistory, isCleared, loadHistory, type PastSum } from './history';

  // What a screen reader says for a button. The digits say themselves.
  const NAMES: Partial<Record<(typeof KEYS)[number], string>> = {
    C: 'Clear',
    Backspace: 'Delete last character',
    '÷': 'Divide',
    '×': 'Multiply',
    '−': 'Minus',
    '+': 'Plus',
    '.': 'Point',
    '=': 'Equals',
  };

  // `$state.raw` tells Svelte to redraw the page each time one of these is replaced.
  const saved = loadHistory();
  let history = $state.raw(saved);
  // Opens with the last finished sum, if there is one.
  let now = $state.raw<Calculator>(saved.past[0] ? finished(saved.past[0]) : START);
  const shownSum = $derived(showSum(now.sum));

  /** What the calculator shows for a past sum: the same as when it was just finished. */
  function finished({ sum, answer }: PastSum): Calculator {
    return { sum, answer };
  }

  function use(key: string) {
    const wasFinished = now.answer !== undefined;
    now = press(now, key);
    // Pressing = again on a finished sum does not finish it a second time.
    if (now.answer !== undefined && !wasFinished) {
      history = addSum(history, { sum: now.sum, answer: now.answer });
    }
  }

  // Some characters arrive without any key press, such as from the symbol panel of Windows. A browser
  // only gives those to a text field. So there is one that nobody sees, and it is emptied at once.
  let field: HTMLInputElement;

  function onfield(event: Event) {
    // Japanese and others are put together from several keys first. Wait until that is done.
    if (event instanceof InputEvent && event.isComposing) return;
    const text = field.value;
    field.value = '';
    // Undo and redo put back what was in the field before, and the sum has that already.
    if (event instanceof InputEvent && event.inputType.startsWith('history')) return;
    keysIn(text).forEach(use);
  }

  /** Makes the field receive what is typed, and Enter mean = and not a button that Tab was on. */
  function listen() {
    // Not on a phone or tablet: there the buttons are for typing, and a field may bring up a keyboard
    // or a bar over them.
    if (matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true });
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  /** The button that was clicked. The click itself can be on a text inside it. */
  const buttonAt = ({ target }: Event) =>
    target instanceof Element ? target.closest('button') : null;

  // Clicking in the history can put something else under the mouse: the page scrolls up to show the
  // sum, or the question comes. The second half of a double-click must do nothing there. `detail` counts
  // the clicks that follow each other quickly in one place.
  let clickedInHistory: HTMLButtonElement | null = null;
  const isSecondHalf = (event: MouseEvent) =>
    event.detail > 1 && clickedInHistory !== null && buttonAt(event) !== clickedInHistory;

  /** A mouse click must not leave a button selected, or Enter would press it again instead of =. */
  function onmousedown(event: MouseEvent) {
    if (buttonAt(event) || isSecondHalf(event)) event.preventDefault();
  }

  function onclickcapture(event: MouseEvent) {
    if (isSecondHalf(event)) {
      event.stopPropagation();
      return;
    }
    const clicked = buttonAt(event);
    clickedInHistory = clicked?.closest('.history') ? clicked : null;
    if (clickedInHistory) lastInHistory = event;
  }

  function onclick(event: MouseEvent) {
    const onButton = buttonAt(event) !== null;
    // Enter and Space click the button that Tab is on, too. It stays selected, to go on from there.
    if (onButton && event.detail === 0) return;
    // Someone who has just selected the answer wants to copy it. The field would undo that.
    if (onButton || getSelection()?.type !== 'Range') listen();
  }

  function onpaste(event: ClipboardEvent) {
    event.preventDefault();
    const get = (type: string) => event.clipboardData?.getData(type);
    const text = get('text/plain');
    if (text) now = paste(now, text, get('text/html'), get('text/rtf'));
    listen();
  }

  function onkey(event: KeyboardEvent) {
    // These keys are for the characters that are still being put together. Safari marks the last one
    // only with this number. Keys for accents can have it too, and those do count. For a typed character
    // the number means something else: there, 229 is the letter å.
    const isLastOne = event.type === 'keydown' && event.keyCode === 229 && event.key !== 'Dead';
    if (event.isComposing || isLastOne) return;
    // Answers the question with no, instead of clearing the sum.
    if (event.key === 'Escape' && isAsking) {
      keepHistory();
      return;
    }
    // Ctrl and A finds nothing to select in the field. Without it, the browser selects the whole page.
    // 65 is the A, also with Caps Lock on or with another alphabet.
    if ((event.ctrlKey || event.metaKey) && event.keyCode === 65) field.blur();
    // Enter and Space on a button that was reached with Tab already press that button.
    const pressesButton = event.key === 'Enter' || event.key === ' ';
    if (pressesButton && event.target instanceof HTMLButtonElement) return;
    const key = keyFor(event);
    if (key === undefined) return;
    // Tells the browser that a typed character is taken. Firefox opens a search bar on /, and the
    // rest of the sum would end up in there.
    // The number pad would scroll the page with Num Lock off.
    if (event.type === 'keypress' || event.code.startsWith('Numpad')) event.preventDefault();
    use(key);
    listen();
  }

  // Two thumbs typing quickly are on the screen together for a moment. Browsers send no click then, so
  // both digits would be lost. So tootee follows each finger itself. These are the buttons that were
  // touched and do not count yet, in the order the fingers came down: 12 must never become 21.
  let touched: string[] = [];

  // A finger that taps a past sum twice must not press the button that the page has scrolled under it
  // in between. A touch has no `detail` that tells, so this compares the time and the place.
  let lastInHistory: MouseEvent | undefined;
  function isSecondTap({ changedTouches: [finger], timeStamp }: TouchEvent) {
    if (!finger || !lastInHistory || timeStamp - lastInHistory.timeStamp > 500) return false;
    const { clientX, clientY } = lastInHistory;
    return Math.hypot(finger.clientX - clientX, finger.clientY - clientY) < 30;
  }

  function ontouch(event: TouchEvent, key: string) {
    // With no other finger on the screen, nothing else can still be waiting.
    if (event.touches.length === 1) touched = [];
    if (!isSecondTap(event)) touched.push(key);
  }

  function onlift(event: TouchEvent, key: string) {
    // Asks the browser for no click after this. Only if that worked does the button count here, so a
    // tap can never count twice.
    event.preventDefault();
    if (!event.defaultPrevented) return;
    // Any button touched before this one counts first, even if its finger is still down.
    for (const each of touched.splice(0, touched.indexOf(key) + 1)) use(each);
    listen();
  }

  /** The browser took the fingers over to scroll or zoom the page, so they pressed nothing. */
  function onpointercancel() {
    touched = [];
  }

  // Whether the question is there that comes before clearing the history.
  let isAsking = $state(false);
  let clearButton = $state<HTMLButtonElement>();
  let keepButton = $state<HTMLButtonElement>();

  async function askToClear(event: MouseEvent) {
    // Otherwise `onclick` above would take the keyboard away from the question again.
    event.stopPropagation();
    isAsking = true;
    await tick();
    // This also makes a screen reader read the question. It is the safe answer, so pressing Enter too
    // often clears nothing.
    keepButton?.focus();
  }

  async function keepHistory() {
    isAsking = false;
    await tick();
    clearButton?.focus();
  }

  /** Shows what is stored, after clearing here or after a change in another tootee window. */
  function showHistory(next: typeof history) {
    const wasCleared = isCleared(history.past, next.past);
    history = next;
    if (!wasCleared) return;
    isAsking = false;
    // A finished sum on the screen is part of the history. An unfinished one is not, and stays.
    if (now.answer !== undefined) now = START;
    // The button that the keyboard was on may be gone.
    listen();
  }

  const clearAll = () => showHistory(clearHistory());

  // The browser reports every change that another window makes. Clearing a long history gives one report
  // for each sum, so this waits a moment and then looks once. It must not start waiting again at each
  // report: a page that saves something all the time would then hold it up for ever.
  let reload: ReturnType<typeof setTimeout> | undefined;
  function onstorage() {
    reload ??= setTimeout(() => {
      reload = undefined;
      showHistory(loadHistory(history));
    }, 50);
  }

  /** Going back to a page the browser had put aside: it was not told what changed since. */
  function onpageshow(event: PageTransitionEvent) {
    if (event.persisted) showHistory(loadHistory(history));
  }

  function pick(entry: PastSum) {
    now = finished(entry);
    // On a small screen the sum can be out of sight above the list.
    watch.scrollIntoView({ block: 'nearest' });
  }

  // Once, when the page is there.
  $effect(listen);

  // A sum longer than its place shows its end, because that is where the typing happens. Svelte runs
  // this again each time the sum changes.
  let watch: HTMLElement;
  let sumPlace: HTMLElement;
  $effect(() => {
    if (shownSum) sumPlace.scrollTop = sumPlace.scrollHeight;
  });
</script>

<!-- The browser copies only after `oncopy`, and what is selected must still be selected then. -->
<svelte:window
  onkeydown={onkey}
  onkeypress={onkey}
  oncopy={() => setTimeout(listen)}
  {onpaste}
  {onmousedown}
  {onclickcapture}
  {onclick}
  {onpointercancel}
  {onstorage}
  {onpageshow}
/>

<main>
  <h1>{APP_NAME}</h1>
  <input
    class="field"
    bind:this={field}
    aria-label="Type or paste a sum"
    inputmode="none"
    autocomplete="off"
    autocapitalize="off"
    spellcheck="false"
    oninput={onfield}
    oncompositionend={onfield}
  />
  <div class="watch" bind:this={watch}>
    <p class="sum" bind:this={sumPlace}>Sum: <span data-testid="sum">{shownSum}</span></p>
    <div class="result">
      <p>Answer: <output data-testid="answer">{now.answer}</output></p>
      <p class="problem" role="alert">{showProblem(now.problem)}</p>
    </div>
  </div>

  <div class="buttons">
    {#each KEYS as key (key)}
      <button
        type="button"
        class={{
          wide: key === 'C' || key === '0',
          gold: !/[\d.=]/.test(key),
          equals: key === '=',
        }}
        aria-label={NAMES[key]}
        ontouchstart={(event) => ontouch(event, key)}
        ontouchend={(event) => onlift(event, key)}
        onclick={() => use(key)}
      >
        <span class="face">
          {#if key === 'Backspace'}
            <svg viewBox="0 0 32 24" aria-hidden="true">
              <path d="M11 3h16a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H11L2 12zM15 8l8 8M23 8l-8 8" />
            </svg>
          {:else}{key}{/if}
        </span>
      </button>
    {/each}
  </div>

  <section class="history" aria-labelledby="history-title">
    <header>
      <h2 id="history-title">History</h2>
      <div class="clear">
        {#if isAsking}
          <p id="question">Clear the whole history for good?</p>
          <button
            type="button"
            bind:this={keepButton}
            aria-describedby="question"
            onclick={keepHistory}
          >
            Keep it
          </button>
          <button type="button" onclick={clearAll}>Yes, clear it</button>
        {:else if history.past.length > 0}
          <button type="button" bind:this={clearButton} onclick={askToClear}>Clear history</button>
        {/if}
      </div>
    </header>
    <div class="past">
      <!-- Always there, so that a screen reader notices when its text changes. -->
      <p role="status">
        {#if history.past.length === 0}No past sums.{/if}
        {#if !history.isKept}
          This browser is not saving every sum. What is not saved will be gone when you close
          tootee.
        {/if}
      </p>
      <!-- The role seems double, but Safari forgets that this is a list when it has no numbers. -->
      <ol role="list">
        {#each history.past as entry (entry.id)}
          <li>
            <button type="button" onclick={() => pick(entry)}>
              <span class="past-sum">{showSum(entry.sum)}</span>
              <!-- ≈ already says "about equal to". -->
              <span class="answer">{entry.answer.startsWith('≈') ? '' : '= '}{entry.answer}</span>
            </button>
          </li>
        {/each}
      </ol>
    </div>
  </section>
</main>

<style>
  /*
    Where things are. On a phone the watch is above the buttons, and the history below them. Where there
    is room, the watch is on the left.

    --dial is how large the watch is: from its middle to the edge of the dial. The case makes it 1.075
    times as large. It only depends on the window, so nothing a person types can move the buttons.
  */
  main {
    --key: 3.9rem;
    --gap: 0.6rem;
    /* As wide as fits, but on a short screen small enough to leave room for the buttons. */
    --dial: min(
      44vw,
      15rem,
      max(7.5rem, (100svh - 5 * var(--key) - 4 * var(--gap) - 2.6rem) / 2.15)
    );
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 25rem);
    justify-content: center;
    padding: 0.4rem 1.25rem 2rem;
  }

  h1 {
    position: absolute;
    top: 0.5rem;
    left: 1rem;
    z-index: 1;
    font-size: 1.1rem;
    line-height: 1.2;
  }

  .watch {
    min-height: calc(var(--dial) * 2.15);
    /* Until the watch is drawn here, the name stands above the sum. */
    padding-top: 2.5rem;
    margin-bottom: 0.8rem;
  }

  @media (min-width: 60rem), (min-width: 36rem) and (orientation: landscape) {
    main {
      --page: min(100vw, 90rem);
      --side: clamp(12.5rem, 32vw, 21rem);
      --middle-gap: clamp(1rem, 5vw, 4rem);
      --left: clamp(1rem, 3.125vw, 2.5rem);
      --right: clamp(1rem, 5.625vw, 4.5rem);
      --key: clamp(2.75rem, (100svh - 4.4rem) / 5, 3.9rem);
      --dial: max(
        6rem,
        min(
          44.5svh,
          30rem,
          (var(--page) - var(--side) - var(--middle-gap) - var(--left) - var(--right)) / 2.155
        )
      );
      grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) var(--side);
      column-gap: var(--middle-gap);
      max-width: 90rem;
      margin: 0 auto;
      padding: 1rem var(--right) 1rem var(--left);
    }

    h1 {
      top: 1rem;
      left: var(--left);
    }

    /* Stays in sight while the history scrolls by. */
    .watch {
      position: sticky;
      top: 0.5rem;
      grid-row: 1 / 3;
      align-self: start;
      margin: -0.5rem 0 0;
    }

    /* With enough height the whole page is in sight, and only the history itself scrolls. */
    @media (min-height: 44rem) {
      main {
        height: min(100svh, 62rem);
        margin-top: max(0px, (100svh - 62rem) / 2);
        padding-block: 2.5rem 1.5rem;
      }

      h1 {
        top: 2rem;
        font-size: 1.6rem;
      }

      .watch {
        align-self: center;
        margin: 0;
        translate: 0 -0.5rem;
      }

      main > .history {
        height: auto;
        min-height: 0;
      }
    }
  }

  /* Out of sight, but still there for the browser and for screen readers. */
  .field {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    border: 0;
    opacity: 0;
    overflow: hidden;
    pointer-events: none;
  }

  .watch p {
    overflow-wrap: anywhere;
    line-height: 1.5rem;
  }

  /* Shows that typing goes into the sum. */
  .field:focus-visible ~ .watch .sum {
    outline: 1px solid;
  }

  /* The texts have places of a fixed height, so that the buttons below never move and a second click
     cannot hit another one. A long sum scrolls. */
  .sum {
    height: 4.5rem;
    margin-bottom: 0.5rem;
    overflow-y: auto;
  }

  /* An answer and a message are never there together, so they share a place. It has room for the
     longest answer, also on a small phone with letters twice their usual size. With even larger ones
     it grows: part of an answer must never be hidden, because the rest looks like another answer. */
  .result {
    min-height: 6rem;
    margin-bottom: 0.5rem;
  }

  /* Can only be selected as a whole. A double-click would leave out the − of −3, and the ≈ of a rounded
     answer, which could then be pasted as if it were exact. */
  output {
    -webkit-user-select: all;
    user-select: all;
  }

  .problem {
    max-height: 4.5rem;
    overflow-y: auto;
  }

  .buttons {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--gap);
    /* On a phone, two quick taps are two key presses, not a zoom. */
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;
  }

  .buttons button {
    height: var(--key);
    border-radius: 99px;
  }

  .wide {
    grid-column: span 2;
  }

  /* Push buttons turned from dark steel, with one bright edge where the light meets them. */
  .face {
    display: grid;
    place-items: center;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(#24272d, #121418);
    box-shadow:
      inset 0 1px 0 #ffffff38,
      inset 0 0 0 1px #ffffff12,
      0 5px 12px #000000a0;
    font-size: 1.6rem;
    line-height: 1;
  }

  .gold .face {
    color: var(--gold);
    font-size: 1.9rem;
  }

  .gold.wide .face {
    font-size: 1.6rem;
  }

  .equals .face {
    background: linear-gradient(160deg, #f8e4bd, #d9ae72 55%, #c4935a);
    color: #1b1208;
    font-size: 1.9rem;
  }

  @media (hover: hover) {
    .buttons button:hover .face {
      filter: brightness(1.15);
    }
  }

  .face svg {
    width: min(1.15em, 72%);
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  /* Its place always has the same size, full or empty, so that it never moves the buttons. The question
     takes its room from the list. */
  .history {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    height: 22rem;
    margin-top: 1.6rem;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    min-height: 2.9rem;
  }

  h2 {
    font-size: 1.15rem;
    line-height: 1.5;
  }

  /* "Yes" is at the other end, or below, where "Clear history" never was. The second of two quick taps
     must not hit it, and not every phone says that a tap is the second one. */
  .clear {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.4rem 1rem;
  }

  .clear:has(#question),
  #question {
    flex-basis: 100%;
  }

  .clear button {
    padding: 0.25rem 0;
    border-bottom: 1px solid var(--quiet);
  }

  .past {
    overflow-y: auto;
    overflow-wrap: anywhere;
    line-height: 1.4;
    scrollbar-width: thin;
    scrollbar-color: #6b6452 #0000;
  }

  ol {
    list-style: none;
  }

  /* The browser skips the work for entries that are out of sight, so a long list opens quickly. */
  li {
    content-visibility: auto;
    contain-intrinsic-size: auto 4rem;
  }

  li + li {
    border-top: 1px solid var(--line);
  }

  li button {
    width: 100%;
    padding: 0.65rem 0.25rem;
    text-align: start;
    /* Shows where the keyboard is. Outside the button it could be cut off. */
    outline-offset: -2px;
  }

  li button:hover {
    background: var(--line);
  }

  /* A long sum ends in … after two lines. The whole answer always shows. */
  .past-sum {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    color: var(--quiet);
  }

  .answer {
    display: block;
    font-size: 1.3rem;
    /* Or the = would stand alone on its line before a long number. */
    word-break: break-all;
  }
</style>
