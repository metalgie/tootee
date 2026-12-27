<!--
  A quiet button that installs tootee. It is only there while the browser offers that, which it does not
  when tootee is installed already. Some browsers, such as Safari and Firefox, never tell the page, so
  there is no button there. README.md says how to install. Why: docs/adr/0008-installing-and-updating.md.
-->
<script lang="ts">
  import { APP_NAME } from './app-info';

  /** `ondone` is called when the button goes away, because the keyboard may have been on it. */
  let { ondone }: { ondone: () => void } = $props();

  // Only Chrome, Edge and their relatives have this event, so TypeScript does not know it.
  type Offer = Event & { prompt: () => Promise<unknown> };
  let offer = $state.raw<Offer>();

  function onoffer(event: Event) {
    // Some phones would put a bar over the page. The button of the browser itself stays.
    event.preventDefault();
    offer = event as Offer;
  }

  function install() {
    // Each offer works once. The browser asks the person, and does the rest.
    offer?.prompt().catch(() => undefined);
    offer = undefined;
    ondone();
  }

  $effect(() => {
    // The person said yes, here or with the button of the browser.
    const oninstalled = () => (offer = undefined);
    window.addEventListener('beforeinstallprompt', onoffer);
    window.addEventListener('appinstalled', oninstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onoffer);
      window.removeEventListener('appinstalled', oninstalled);
    };
  });
</script>

{#if offer}
  <button type="button" aria-label="Install {APP_NAME}" onclick={install}>Install</button>
{/if}

<style>
  /* In the empty corner opposite the name: App.svelte says where that is. It takes no room, so it can
     appear without moving anything. */
  button {
    --around: 0.9rem;
    position: absolute;
    top: calc(var(--corner-top) - var(--around));
    right: calc(var(--corner-right) - var(--around));
    z-index: 1;
    /* The place to touch is larger than the word. */
    padding: var(--around);
    /* On a small phone with very large letters, the word must still fit beside the watch. */
    font-size: min(1rem, 5vw);
    line-height: 1.32;
    text-decoration: underline 1px var(--quiet);
    text-underline-offset: 0.3em;
  }
</style>
