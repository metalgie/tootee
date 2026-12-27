<!-- The buttons. Every design gives them its own looks with CSS, and they never move. -->
<script lang="ts">
  import { KEYS } from '../../src/calculator';
  import type { Tootee } from './tootee.svelte';
  let { t }: { t: Tootee } = $props();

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
  const kindOf = (key: string) =>
    /\d|\./.test(key)
      ? 'digit'
      : key === '='
        ? 'equals'
        : key.length > 1 || key === 'C'
          ? 'edit'
          : 'sign';

  function remember(key: string) {
    return (element: HTMLElement) => {
      t.buttons[key] = element;
    };
  }
</script>

<div class="buttons">
  {#each KEYS as key, index (key)}
    <button
      type="button"
      class={['key', kindOf(key), { wide: key === 'C' || key === '0' }]}
      style:--i={index}
      aria-label={NAMES[key]}
      ontouchstart={(event) => t.ontouch(event, key)}
      ontouchend={(event) => t.onlift(event, key)}
      onclick={() => t.use(key)}
    >
      <!-- Only this inner part ever moves. The button around it, which takes the click, stays put. -->
      <span class="face" {@attach remember(key)}>
        {#if key === 'Backspace'}
          <svg viewBox="0 0 32 24" aria-hidden="true">
            <path d="M11 3h16a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H11L2 12z" />
            <path class="cross" d="m15 8 8 8m0-8-8 8" />
          </svg>
        {:else}<span class="label">{key}</span>{/if}
      </span>
    </button>
  {/each}
</div>
