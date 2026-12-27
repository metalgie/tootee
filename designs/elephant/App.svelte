<!-- The elephant that toots: a paper puppet film. It takes in air while you type, and toots the answer. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { APP_NAME } from '../../src/app-info';
  import Keys from '../shared/Keys.svelte';
  import Listen from '../shared/Listen.svelte';
  import Past from '../shared/Past.svelte';
  import { chance, fit, hash, wantsCalm } from '../shared/fit';
  import { Tootee } from '../shared/tootee.svelte';
  import Elephant from './Elephant.svelte';
  import { toot } from './toot';

  const t = new Tootee('elephant');
  const PAPERS = ['#d6321f', '#0b7a6c', '#8a1f5f', '#2450b5'];
  const SCRAPS = Array.from({ length: 34 }, (_, index) => index);

  let screen: HTMLElement;
  let result: HTMLElement;
  let sum: HTMLElement;
  let party: HTMLElement;
  let elephant: ReturnType<typeof Elephant>;
  let room = $state.raw({ width: 0, height: 0 });
  let place = $state.raw({ width: 0, height: 0 });
  // Goes up with each new answer, so that its digits are new too and pop up again.
  let turn = $state(0);
  let isLoud = $state(false);
  let lastToot = 0;

  const hasResult = $derived(t.now.answer !== undefined || t.now.problem !== undefined);
  const breath = $derived(Math.min(t.now.sum.length / 12, 1));

  const sumSize = $derived.by(() => {
    const wide = room.width > 700;
    const size = hasResult
      ? { width: room.width, height: wide ? 60 : 52, largest: wide ? 44 : 28 }
      : { width: room.width, height: room.height, largest: wide ? 120 : 60 };
    return Math.max(
      fit(t.shownSum || '0', 'Grandstander', { ...size, lineHeight: 1.2 }).size * 0.95,
      20,
    );
  });

  /** The digits of the answer, each cut from its own paper and put down slightly crooked. */
  const cut = $derived.by(() => {
    const { answer } = t.now;
    if (answer === undefined || place.width === 0) return [];
    const { size, lines, glyphs, lineWidths } = fit(answer, 'Rammetto', {
      width: place.width * 0.96,
      height: place.height,
      largest: room.width > 700 ? 200 : 104,
      lineHeight: 1.08,
      space: 0.05,
    });
    const chances = chance(hash(answer));
    const first = Math.floor(chances() * PAPERS.length);
    return glyphs.map((glyph, index) => ({
      ...glyph,
      size: size * (glyph.raised ? 0.55 : 1),
      left:
        place.width / 2 + (glyph.x + glyph.width / 2 - (lineWidths[glyph.line] ?? 0) / 2) * size,
      top:
        place.height / 2 +
        (glyph.line - (lines - 1) / 2) * size * 1.08 -
        (glyph.raised ? size * 0.3 : 0),
      // A minus or a point that is crooked could be taken for something else.
      tilt: /\d/.test(glyph.character) ? (chances() - 0.5) * 9 : 0,
      paper: PAPERS[(first + index) % PAPERS.length],
    }));
  });

  /** Blows paper scraps out of the trunk. They only move by themselves, so typing never waits. */
  function blow(seed: string, howMany: number) {
    if (wantsCalm.matches) return;
    const chances = chance(hash(seed));
    [...party.children].slice(0, howMany).forEach((scrap, index) => {
      const angle = -1.25 + chances() * 1.5;
      const far = 180 + chances() * Math.min(innerWidth * 0.62, 760);
      const x = Math.cos(angle) * far;
      const y = Math.sin(angle) * far * 0.62;
      const spin = (chances() - 0.5) * 900;
      const size = 0.7 + chances() * 0.9;
      scrap.getAnimations().forEach((old) => old.cancel());
      scrap.animate(
        [
          { transform: `translate(0, 0) rotate(0deg) scale(0.2)`, opacity: 1 },
          {
            transform: `translate(${x * 0.72}px, ${y}px) rotate(${spin * 0.5}deg) scale(${size})`,
            opacity: 1,
            offset: 0.3,
            easing: 'ease-in',
          },
          {
            transform: `translate(${x}px, ${y + 260 + chances() * 240}px) rotate(${spin}deg) scale(${size})`,
            opacity: 1,
            offset: 0.9,
          },
          {
            transform: `translate(${x}px, ${y + 540}px) rotate(${spin}deg) scale(${size})`,
            opacity: 0,
          },
        ],
        // The steps are what makes it look like a puppet film.
        { duration: 1500 + chances() * 700, delay: 90 + index * 9, easing: 'steps(22)' },
      );
    });
  }

  // Once, when the page is there. An `$effect` would start all of this again after every key.
  onMount(() => {
    t.top = screen;
    if (t.now.answer !== undefined) elephant.settle();
    t.on({
      key: (_, button) => {
        if (t.now.answer === undefined && t.now.problem === undefined) elephant.sniff();
        if (wantsCalm.matches) return;
        button?.animate(
          [
            { transform: 'translateY(5px) rotate(-1.5deg)' },
            { transform: 'translateY(-3px) rotate(1deg)' },
            { transform: 'none' },
          ],
          { duration: 250, easing: 'steps(3)' },
        );
      },
      answer: (answer, whole, isNew) => {
        turn += 1;
        elephant.toot();
        if (!isNew) return;
        // Someone who does many sums in a row gets a small puff each time, and not a storm.
        const isQuick = performance.now() - lastToot < 4000;
        lastToot = performance.now();
        blow(whole + answer, isQuick ? 10 : SCRAPS.length);
        if (isLoud) toot();
      },
      leave: () => elephant.relax(),
      problem: () => elephant.sigh(),
    });
    const watch = new ResizeObserver(() => {
      room = { width: screen.clientWidth, height: screen.clientHeight - 70 };
      place = { width: result.clientWidth, height: result.clientHeight };
    });
    watch.observe(screen);
    watch.observe(result);
    return () => watch.disconnect();
  });

  $effect(() => {
    if (t.shownSum) sum.scrollTop = sum.scrollHeight;
  });
</script>

<Listen {t} />

<main class={{ 'has-result': hasResult }}>
  <div class="rays" aria-hidden="true"></div>
  <header class="top">
    <h1>{APP_NAME}</h1>
    <button type="button" class="sound" aria-pressed={isLoud} onclick={() => (isLoud = !isLoud)}>
      {isLoud ? 'Sound is on' : 'Sound is off'}
    </button>
  </header>

  <div class="screen" bind:this={screen}>
    <p class="sum" bind:this={sum} style:font-size="{sumSize}px">
      <span data-testid="sum">{t.shownSum}</span>
    </p>
    <div class="result" bind:this={result}>
      {#key turn}
        <div class="cut" aria-hidden="true">
          {#each cut as glyph, index (index)}
            <span
              style:left="{glyph.left}px"
              style:top="{glyph.top}px"
              style:font-size="{glyph.size}px"
              style:color={glyph.paper}
              style:rotate="{glyph.tilt}deg"
              style:--wait="{Math.min(index * 40, 400)}ms"
            >
              <b>{glyph.character}</b>
            </span>
          {/each}
        </div>
      {/key}
      <output class="answer" data-testid="answer">{t.now.answer}</output>
      <p class="problem" role="alert">{t.now.problem}</p>
    </div>
  </div>

  <div class="stage">
    <Elephant bind:this={elephant} {breath} />
    <div class="party" bind:this={party} aria-hidden="true">
      {#each SCRAPS as scrap (scrap)}<i></i>{/each}
    </div>
  </div>

  <Keys {t} />
  <Past {t} empty="Nothing here yet. Finish a sum and it goes on the roll." />
</main>
