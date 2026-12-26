<!-- The whole page. Plain on purpose: the real design comes later, once the owner has picked one. -->
<script lang="ts">
  import { APP_NAME } from './app-info';
  import { keyFor, KEYS, press, START, type Calculator } from './calculator';
  import { loadSum, saveSum } from './saved-sum';

  // Opens with the last finished sum, if one was saved. `$state.raw` tells Svelte to redraw the
  // page each time `now` is replaced.
  let now = $state.raw<Calculator>(loadSum() ?? START);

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
</script>

<svelte:window onkeydown={onkey} onkeypress={onkey} />

<main>
  <h1>{APP_NAME}</h1>
  <p>Sum: <span data-testid="sum">{now.sum}</span></p>
  <p>Answer: <output data-testid="answer">{now.answer}</output></p>
  <p role="alert">{now.problem}</p>
  {#each KEYS as key (key)}
    <!-- A mouse click must not leave the button selected, or Enter would press it again. -->
    <button type="button" onmousedown={(event) => event.preventDefault()} onclick={() => use(key)}>
      {key}
    </button>
  {/each}
</main>

<style>
  span,
  output {
    overflow-wrap: anywhere;
  }

  button {
    min-width: 3rem;
    min-height: 3rem;
  }
</style>
