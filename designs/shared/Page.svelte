<!-- The page that the four grown-up designs share. Their looks come from CSS and from a shader. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { APP_NAME } from '../../src/app-info';
  import { fit, wantsCalm } from './fit';
  import Keys from './Keys.svelte';
  import Listen from './Listen.svelte';
  import Past from './Past.svelte';
  import { layOut, paint, type Look } from './scene';
  import { Tootee } from './tootee.svelte';

  let { name, look }: { name: string; look: Look } = $props();
  // The name and the look of a page never change while it is open.
  // svelte-ignore state_referenced_locally
  const t = new Tootee(name);
  let canvas: HTMLCanvasElement;
  let screen: HTMLElement;
  let result: HTMLElement;
  let sum: HTMLElement;
  let full: HTMLElement;
  let hasChip = $state(true);
  let isWide = $state(true);
  let room = $state.raw({ width: 0, height: 0 });
  let place = $state.raw({ width: 0, height: 0 });
  const hasResult = $derived(t.now.answer !== undefined || t.now.problem !== undefined);
  const digits = $derived(
    t.now.answer === undefined || place.width === 0
      ? []
      : layOut(t.now.answer, look, place.width, place.height, isWide),
  );
  const sumSize = $derived.by(() => {
    if (hasResult) {
      const { size } = fit(t.shownSum || '0', look.font, {
        width: room.width * (look.sumWidth ?? 1),
        height: isWide ? 62 : 48,
        largest: isWide ? 32 : 22,
        lineHeight: 1.3,
      });
      return Math.max(size * 0.95, 17);
    }
    const largest = look.largest[isWide ? 0 : 1] * 0.62;
    const place = { ...room, largest, lineHeight: 1.3 };
    return Math.max(fit(t.shownSum || '0', look.font, place).size * 0.95, 20);
  });

  onMount(() => {
    t.top = screen;
    const scene = paint(look, { canvas, result, buttons: t.buttons });
    hasChip = scene !== undefined;
    if (t.now.answer !== undefined) scene?.show(t.now.answer, t.shownSum, false);
    t.on({
      key: (key, button) => {
        scene?.key(key, button);
        if (wantsCalm.matches) return;
        button?.animate(
          { transform: ['translateY(1.5px) scale(0.975)', 'none'], opacity: [0.7, 1] },
          { duration: 260, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' },
        );
      },
      answer: (answer, whole, isNew) => scene?.show(answer, whole, isNew),
      leave: () => scene?.release(),
      problem: () => scene?.release(),
    });
    const watch = new ResizeObserver(() => {
      isWide = innerWidth >= 960;
      room = { width: full.clientWidth, height: full.clientHeight };
      place = { width: result.clientWidth, height: result.clientHeight };
      scene?.measure();
    });
    for (const element of [canvas, full, result]) watch.observe(element);
    return () => {
      watch.disconnect();
      scene?.stop();
    };
  });

  $effect(() => {
    if (t.shownSum) sum.scrollTop = sum.scrollHeight;
  });
</script>

<Listen {t} />

<main class={[name, { 'has-result': hasResult, 'by-page': !look.drawsDigits || !hasChip }]}>
  <canvas class="scene" bind:this={canvas} aria-hidden="true"></canvas>
  <h1>{APP_NAME}</h1>
  <div class="screen" bind:this={screen}>
    <!-- Only there to know how much room a sum has while it is typed. -->
    <div class="full" bind:this={full}></div>
    <p class="sum" bind:this={sum} style:font-size="{sumSize}px">
      <span data-testid="sum">{t.shownSum}</span>
    </p>
    <div class="result" bind:this={result}>
      <div class="digits" aria-hidden="true">
        {#each digits as { character, size, left, top }, index (index)}
          <span style:left="{left}px" style:top="{top}px" style:font-size="{size}px">
            {character}
          </span>
        {/each}
      </div>
      <output class="answer" data-testid="answer">{t.now.answer}</output>
      <p class="problem" role="alert">{t.now.problem}</p>
    </div>
  </div>
  <Keys {t} />
  <Past {t} empty="Your finished sums appear here." />
</main>
