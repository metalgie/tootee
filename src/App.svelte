<!-- The whole page. Plain on purpose: the real design comes later, once the owner has picked one. -->
<script lang="ts">
  import { APP_NAME } from './app-info';
  import { keyFor, KEYS, press, pressEach, showSum, START, type Calculator } from './calculator';
  import { paste } from './paste';
  import { loadSum, saveSum } from './saved-sum';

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

  // Opens with the last finished sum, if one was saved. `$state.raw` tells Svelte to redraw the
  // page each time `now` is replaced.
  let now = $state.raw<Calculator>(loadSum() ?? START);
  const shownSum = $derived(showSum(now.sum));

  function show(next: Calculator) {
    now = next;
    if (now.answer !== undefined) saveSum(now.sum);
  }

  const use = (key: string) => show(press(now, key));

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
    show(pressEach(now, text));
  }

  /** Makes the field receive what is typed, and Enter mean = and not a button that Tab was on. */
  function listen() {
    // Not on a phone or tablet: there the buttons are for typing, and a field may bring up a keyboard
    // or a bar over them.
    if (matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true });
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  function onclick(event: MouseEvent) {
    const onButton = event.target instanceof HTMLButtonElement;
    // Enter and Space click the button that Tab is on, too. It stays selected, to go on from there.
    if (onButton && event.detail === 0) return;
    // Someone who has just selected the answer wants to copy it. The field would undo that.
    if (onButton || getSelection()?.type !== 'Range') listen();
  }

  function onpaste(event: ClipboardEvent) {
    event.preventDefault();
    const get = (type: string) => event.clipboardData?.getData(type);
    const text = get('text/plain');
    if (text) show(paste(now, text, get('text/html'), get('text/rtf')));
    listen();
  }

  function onkey(event: KeyboardEvent) {
    // These keys are for the characters that are still being put together. Safari marks the last one
    // only with this number. Keys for accents can have it too, and those do count. For a typed character
    // the number means something else: there, 229 is the letter å.
    const isLastOne = event.type === 'keydown' && event.keyCode === 229 && event.key !== 'Dead';
    if (event.isComposing || isLastOne) return;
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

  function ontouch(event: TouchEvent, key: string) {
    // With no other finger on the screen, nothing else can still be waiting.
    if (event.touches.length === 1) touched = [];
    touched.push(key);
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
  {onclick}
  {onpointercancel}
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
  <p class="sum" bind:this={sumPlace}>Sum: <span data-testid="sum">{shownSum}</span></p>
  <div class="result">
    <p>Answer: <output data-testid="answer">{now.answer}</output></p>
    <p class="problem" role="alert">{now.problem}</p>
  </div>
  <div class="buttons">
    {#each KEYS as key (key)}
      <!-- A mouse click must not leave the button selected, or Enter would press it again. -->
      <button
        type="button"
        class={{ wide: key === 'C' || key === '0' }}
        aria-label={NAMES[key]}
        onmousedown={(event) => event.preventDefault()}
        ontouchstart={(event) => ontouch(event, key)}
        ontouchend={(event) => onlift(event, key)}
        onclick={() => use(key)}
      >
        {key === 'Backspace' ? '⌫' : key}
      </button>
    {/each}
  </div>
</main>

<style>
  main {
    max-width: 20rem;
    margin: 0 auto;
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
