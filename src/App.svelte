<!-- The whole page. Plain on purpose: the real design comes later, once the owner has picked one. -->
<script lang="ts">
  import { APP_NAME } from './app-info';
  import { keyFor, KEYS, press, showSum, START, type Calculator } from './calculator';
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

  function use(key: string) {
    now = press(now, key);
    if (key === '=' && now.answer !== undefined) saveSum(now.sum);
  }

  function onkey(event: KeyboardEvent) {
    // Enter and Space on a button that was reached with Tab already press that button.
    const pressesButton = event.key === 'Enter' || event.key === ' ';
    if (pressesButton && event.target instanceof HTMLButtonElement) return;
    const key = keyFor(event);
    if (key === undefined) return;
    // Tells the browser that a typed character is taken. Firefox opens a search bar on /, and the
    // rest of the sum would end up in there.
    if (event.type === 'keypress') event.preventDefault();
    use(key);
  }

  // A sum longer than its place shows its end, because that is where the typing happens. Svelte runs
  // this again each time the sum changes.
  let sumPlace: HTMLElement;
  $effect(() => {
    if (shownSum) sumPlace.scrollTop = sumPlace.scrollHeight;
  });
</script>

<svelte:window onkeydown={onkey} onkeypress={onkey} />

<main>
  <h1>{APP_NAME}</h1>
  <p class="sum" bind:this={sumPlace}>Sum: <span data-testid="sum">{shownSum}</span></p>
  <p class="answer">Answer: <output data-testid="answer">{now.answer}</output></p>
  <p class="problem" role="alert">{now.problem}</p>
  <div class="buttons">
    {#each KEYS as key (key)}
      <!-- A mouse click must not leave the button selected, or Enter would press it again. -->
      <button
        type="button"
        class={{ wide: key === 'C' || key === '0' }}
        aria-label={NAMES[key]}
        onmousedown={(event) => event.preventDefault()}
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

  /* Each text has a place of a fixed height, with room for the longest answer and message. So the
     buttons below never move, and a second click cannot hit another one. A long sum scrolls. */
  p {
    margin: 0.5rem 0;
    overflow-y: auto;
    overflow-wrap: anywhere;
    line-height: 1.5rem;
  }

  .sum,
  .problem {
    height: 4.5rem;
  }

  .answer {
    height: 3rem;
  }

  .buttons {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.25rem;
  }

  button {
    min-height: 3rem;
    font-size: 1.25rem;
    /* On a phone, two quick taps are two key presses, not a zoom. */
    touch-action: manipulation;
  }

  .wide {
    grid-column: span 2;
  }
</style>
