<!-- The kaleidoscope: every sum turns the glass, and every answer has a rose of its own. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { APP_NAME } from '../../src/app-info';
  import { showSum } from '../../src/calculator';
  import Keys from '../shared/Keys.svelte';
  import Listen from '../shared/Listen.svelte';
  import Past from '../shared/Past.svelte';
  import { fit, wantsCalm } from '../shared/fit';
  import { Tootee } from '../shared/tootee.svelte';
  import { turnTable } from './rose';

  const t = new Tootee('kaleidoscope');
  let canvas: HTMLCanvasElement;
  let disc: HTMLElement;
  let result: HTMLElement;
  let digits: HTMLElement;
  let sum: HTMLElement;
  let table = $state.raw<ReturnType<typeof turnTable>>();
  let place = $state.raw({ width: 0, height: 0 });

  const hasResult = $derived(t.now.answer !== undefined || t.now.problem !== undefined);
  const isWide = $derived(place.width > 300);
  const sumSize = $derived.by(() => {
    const room = hasResult
      ? { width: place.width * 0.8, height: isWide ? 54 : 36, largest: isWide ? 30 : 19 }
      : { width: place.width, height: place.height * 1.25, largest: isWide ? 84 : 46 };
    const { size } = fit(t.shownSum || '0', 'Chonburi', { ...room, lineHeight: 1.25 });
    return Math.max(size * 0.94, isWide ? 18 : 15);
  });
  const lines = $derived.by(() => {
    const answer = t.now.answer ?? '';
    const { size, lines } = fit(answer || '0', 'Chonburi', {
      ...place,
      largest: isWide ? 150 : 84,
      lineHeight: 1.12,
    });
    const characters = [...answer];
    const perLine = Math.ceil(characters.length / lines);
    return {
      size: size * 0.97,
      rows: Array.from({ length: lines }, (_, row) =>
        characters.slice(row * perLine, (row + 1) * perLine).join(''),
      ),
    };
  });

  // The small roses are drawn when their sum comes into sight, not all thousand of them at once.
  const waiting = new WeakMap<Element, () => void>();
  const inSight = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      waiting.get(target)?.();
      inSight.unobserve(target);
    }
  });
  const portrait = (text: string) => (element: HTMLCanvasElement) => {
    waiting.set(element, () => table?.portrait(text, element));
    inSight.observe(element);
    return () => inSight.unobserve(element);
  };

  // Once, when the page is there. An `$effect` would start all of this again after every key.
  onMount(() => {
    t.top = disc;
    const made = turnTable(canvas, disc);
    table = made;
    if (t.now.answer !== undefined) made?.turnTo(t.shownSum, 'still');
    t.on({
      key: (_, button) => {
        if (t.now.answer === undefined) made?.turnTo(showSum(t.now.sum), 'key');
        if (wantsCalm.matches) return;
        button?.animate(
          { transform: ['scale(0.93)', 'scale(1.03)', 'scale(1)'] },
          { duration: 260, easing: 'ease-out' },
        );
      },
      answer: (_, whole) => {
        made?.turnTo(whole, 'answer');
        if (wantsCalm.matches) return;
        // The number is there at once. It only comes into focus, like something seen through a lens.
        digits.animate(
          { transform: ['scale(0.8) rotate(-5deg)', 'scale(1.05) rotate(1deg)', 'none'] },
          { duration: 620, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
        );
      },
    });
    const watch = new ResizeObserver(() => {
      place = { width: result.clientWidth, height: result.clientHeight };
      made?.measure();
    });
    watch.observe(result);
    watch.observe(canvas);
    return () => {
      watch.disconnect();
      made?.stop();
    };
  });

  $effect(() => {
    if (t.shownSum) sum.scrollTop = sum.scrollHeight;
  });
</script>

<Listen {t} />

<main class={{ 'has-result': hasResult }}>
  <canvas class="table" bind:this={canvas} aria-hidden="true"></canvas>
  <h1>{APP_NAME}</h1>
  <div class="disc" bind:this={disc}>
    <div class="lens">
      <p class="sum" bind:this={sum} style:font-size="{sumSize}px">
        <span data-testid="sum">{t.shownSum}</span>
      </p>
      <div class="result" bind:this={result}>
        <div class="digits" aria-hidden="true" bind:this={digits} style:font-size="{lines.size}px">
          {#each lines.rows as row, index (index)}<span>{row}</span>{/each}
        </div>
        <output class="answer" data-testid="answer">{t.now.answer}</output>
        <p class="problem" role="alert">{t.now.problem}</p>
      </div>
    </div>
  </div>
  <Keys {t} />
  <Past {t} empty="No roses yet. Every sum you finish leaves one here.">
    {#snippet mark(entry)}
      {#if table}<canvas class="rose" {@attach portrait(showSum(entry.sum))}></canvas>{/if}
    {/snippet}
  </Past>
</main>
