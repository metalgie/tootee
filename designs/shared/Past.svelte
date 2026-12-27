<!-- The history: the list, and the question before clearing it. The looks come from each design. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { PastSum } from '../../src/history';
  import { showSum } from '../../src/calculator';
  import type { Tootee } from './tootee.svelte';
  let { t, empty, mark }: { t: Tootee; empty: string; mark?: Snippet<[PastSum, number]> } =
    $props();
</script>

<section class="history" aria-labelledby="history-title">
  <header>
    <h2 id="history-title">History</h2>
    <div class="clear">
      {#if t.isAsking}
        <p id="question">Clear the whole history for good?</p>
        <button type="button" bind:this={t.keepButton} aria-describedby="question" onclick={t.keep}>
          Keep it
        </button>
        <button type="button" onclick={t.clearAll}>Yes, clear it</button>
      {:else if t.history.past.length > 0}
        <button type="button" bind:this={t.clearButton} onclick={t.ask}>Clear history</button>
      {/if}
    </div>
  </header>
  <div class="past">
    <p role="status">
      {#if t.history.past.length === 0}{empty}{/if}
      {#if !t.history.isKept}
        This browser is not saving every sum. What is not saved will be gone when you close tootee.
      {/if}
    </p>
    <ol role="list">
      {#each t.history.past as entry, index (entry.id)}
        <li>
          <button type="button" onclick={() => t.pick(entry)}>
            {@render mark?.(entry, index)}
            <span class="past-text">
              <span class="past-sum">{showSum(entry.sum)}</span>
              <span class="past-answer">
                {entry.answer.startsWith('≈') ? '' : '= '}{entry.answer}
              </span>
            </span>
          </button>
        </li>
      {/each}
    </ol>
  </div>
</section>
