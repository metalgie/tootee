<!-- The whole page. Plain on purpose: the real design comes later, once the owner has picked one. -->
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
    sumPlace.scrollIntoView({ block: 'nearest' });
  }

  // Once, when the page is there.
  $effect(listen);

  // A sum longer than its place shows its end, because that is where the typing happens. Svelte runs
  // this again each time the sum changes.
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
  <div class="calculator">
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
    <p class="sum" bind:this={sumPlace}>Sum: <span data-testid="sum">{shownSum}</span></p>
    <div class="result">
      <p>Answer: <output data-testid="answer">{now.answer}</output></p>
      <p class="problem" role="alert">{showProblem(now.problem)}</p>
    </div>
    <div class="buttons">
      {#each KEYS as key (key)}
        <button
          type="button"
          class={{ wide: key === 'C' || key === '0' }}
          aria-label={NAMES[key]}
          ontouchstart={(event) => ontouch(event, key)}
          ontouchend={(event) => onlift(event, key)}
          onclick={() => use(key)}
        >
          {key === 'Backspace' ? '⌫' : key}
        </button>
      {/each}
    </div>
  </div>

  <section class="history" aria-labelledby="history-title">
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
  /* The history is below the calculator, or next to it where there is room. Its place always has the
     same size, full or empty, so that it never moves the buttons. */
  main {
    display: grid;
    grid-template-columns: minmax(0, 20rem);
    justify-content: center;
    gap: 1rem 2rem;
  }

  @media (min-width: 45rem) {
    main {
      grid-template-columns: 20rem 20rem;
    }
  }

  p {
    margin: 0;
    overflow-wrap: anywhere;
    line-height: 1.5rem;
  }

  /* Out of sight, but still there for the browser and for screen readers. */
  .field {
    position: absolute;
    width: 1px;
    padding: 0;
    border: 0;
    opacity: 0;
    pointer-events: none;
  }

  /* Shows that typing goes into the sum. */
  .field:focus-visible + .sum {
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

  /* "Yes" is at the other end, or below, where "Clear history" never was. The second of two quick taps
     must not hit it, and not every phone says that a tap is the second one. */
  .clear {
    display: flex;
    flex-wrap: wrap;
    place-content: start space-between;
    min-height: 5rem;
  }

  #question {
    flex-basis: 100%;
  }

  .past {
    height: 20rem;
    overflow-y: auto;
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  /* The browser skips the work for entries that are out of sight, so a long list opens quickly. */
  li {
    content-visibility: auto;
    contain-intrinsic-size: auto 4rem;
  }

  li button {
    width: 100%;
    text-align: start;
    overflow-wrap: anywhere;
    /* Shows where the keyboard is. Outside the button it could be cut off. */
    outline-offset: -3px;
  }

  /* A long sum ends in … after two lines. The whole answer always shows. */
  .past-sum {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
  }

  .answer {
    display: block;
  }

  .buttons {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.25rem;
    /* On a phone, two quick taps are two key presses, not a zoom. */
    touch-action: manipulation;
  }

  button {
    min-height: 3rem;
    font-size: 1.25rem;
  }

  .wide {
    grid-column: span 2;
  }
</style>
