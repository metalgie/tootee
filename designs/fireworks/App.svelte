<!-- Fireworks on the lake: the answer burns in the sky, and the water shows it once more. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { APP_NAME } from '../../src/app-info';
  import Keys from '../shared/Keys.svelte';
  import Listen from '../shared/Listen.svelte';
  import Past from '../shared/Past.svelte';
  import { fit, hash, wantsCalm } from '../shared/fit';
  import { Tootee } from '../shared/tootee.svelte';
  import { FONT, light } from './night';

  const t = new Tootee('fireworks');
  const SAME: Record<string, string> = { '*': '×', x: '×', '/': '÷', '-': '−' };
  /** The light around each digit. */
  const GLOWS = ['#ff9d2e', '#ff4b57', '#28d98c', '#ff4fa0', '#4a90ff', '#a06bff'];
  let canvas: HTMLCanvasElement;
  let screen: HTMLElement;
  let result: HTMLElement;
  let digits: HTMLElement;
  let sum: HTMLElement;
  let room = $state.raw({ width: 0, height: 0 });
  let place = $state.raw({ width: 0, height: 0 });

  const hasResult = $derived(t.now.answer !== undefined || t.now.problem !== undefined);
  const isWide = $derived(room.width > 700);
  const sumSize = $derived.by(() => {
    const size = hasResult
      ? { width: room.width * 0.8, height: isWide ? 60 : 52, largest: isWide ? 42 : 27 }
      : { width: room.width, height: room.height, largest: isWide ? 112 : 60 };
    return Math.max(fit(t.shownSum || '0', FONT, { ...size, lineHeight: 1.2 }).size * 0.95, 20);
  });

  /** Each digit stands exactly inside its own row of lights, so both use the same places. */
  const cut = $derived.by(() => {
    const { answer } = t.now;
    if (answer === undefined || place.width === 0) return [];
    const { size, lines, glyphs, lineWidths } = fit(answer, FONT, {
      width: place.width * 0.94,
      height: place.height,
      largest: isWide ? 190 : 104,
      lineHeight: 1.1,
      space: 0.03,
    });
    const first = hash(answer);
    return glyphs.map((glyph, index) => ({
      glow: GLOWS[(first + index) % GLOWS.length],
      character: glyph.character,
      size: size * (glyph.raised ? 0.55 : 1),
      left:
        place.width / 2 + (glyph.x + glyph.width / 2 - (lineWidths[glyph.line] ?? 0) / 2) * size,
      top:
        place.height / 2 +
        (glyph.line - (lines - 1) / 2) * size * 1.1 -
        (glyph.raised ? size * 0.28 : 0),
    }));
  });

  // Once, when the page is there. An `$effect` would start all of this again after every key.
  onMount(() => {
    t.top = screen;
    const night = light({ canvas, result, buttons: t.buttons });
    if (t.now.answer !== undefined) night?.show(t.now.answer, t.shownSum, false);
    t.on({
      key: (key, button) => {
        night?.key(SAME[key] ?? key);
        if (wantsCalm.matches) return;
        button?.animate(
          { transform: ['scale(0.92)', 'scale(1.04)', 'none'], opacity: [0.75, 1, 1] },
          { duration: 320, easing: 'ease-out' },
        );
      },
      answer: (answer, whole, isNew) => {
        night?.show(answer, whole, isNew);
        if (wantsCalm.matches) return;
        // White hot at first. The number itself is there from the first moment.
        digits.animate(
          { filter: ['brightness(1.6) blur(1.5px)', 'none'], transform: ['scale(1.07)', 'none'] },
          { duration: 500, easing: 'ease-out' },
        );
      },
      leave: () => night?.release(),
      problem: () => night?.release(),
    });
    const watch = new ResizeObserver(() => {
      room = { width: screen.clientWidth, height: screen.clientHeight - 80 };
      place = { width: result.clientWidth, height: result.clientHeight };
      night?.measure();
    });
    watch.observe(screen);
    watch.observe(result);
    watch.observe(canvas);
    return () => {
      watch.disconnect();
      night?.stop();
    };
  });

  $effect(() => {
    if (t.shownSum) sum.scrollTop = sum.scrollHeight;
  });
</script>

<Listen {t} />

<main class={{ 'has-result': hasResult }}>
  <canvas class="night" bind:this={canvas} aria-hidden="true"></canvas>
  <div class="screen" bind:this={screen}>
    <h1>{APP_NAME}</h1>
    <p class="sum" bind:this={sum} style:font-size="{sumSize}px">
      <span data-testid="sum">{t.shownSum}</span>
    </p>
    <div class="result" bind:this={result}>
      <div class="digits" aria-hidden="true" bind:this={digits}>
        {#each cut as glyph, index (index)}
          <span
            style:--glow={glyph.glow}
            style:left="{glyph.left}px"
            style:top="{glyph.top}px"
            style:font-size="{glyph.size}px"
          >
            {glyph.character}
          </span>
        {/each}
      </div>
      <output class="answer" data-testid="answer">{t.now.answer}</output>
      <p class="problem" role="alert">{t.now.problem}</p>
    </div>
  </div>
  <Keys {t} />
  <Past {t} empty="Nothing yet. Finish a sum and it is remembered here." />
</main>
