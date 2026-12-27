<!-- Hears the keyboard, pasting and other windows. The text field in it is never seen. -->
<script lang="ts">
  import type { Tootee } from './tootee.svelte';
  let { t }: { t: Tootee } = $props();
  $effect(() => t.listen());
</script>

<svelte:window
  onkeydown={t.onkey}
  onkeypress={t.onkey}
  oncopy={t.oncopy}
  onpaste={t.onpaste}
  onmousedown={t.onmousedown}
  onclickcapture={t.onclickcapture}
  onclick={t.onclick}
  onpointercancel={t.onpointercancel}
  onstorage={t.onstorage}
  onpageshow={t.onpageshow}
/>

<input
  class="field"
  bind:this={t.field}
  aria-label="Type or paste a sum"
  inputmode="none"
  autocomplete="off"
  autocapitalize="off"
  spellcheck="false"
  oninput={t.onfield}
  oncompositionend={t.onfield}
/>
