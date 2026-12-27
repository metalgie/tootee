<!--
  The watch behind the sum: a steel case, a midnight-blue dial with an engraved ring, and a gold hand.
  It is only a picture, so screen readers skip it. The texts on it are in App.svelte.

  It is drawn once. After that only three things ever turn, and the browser can turn a finished drawing
  without drawing it again, also while the page is busy. Why: docs/adr/0007-drawing-the-watch.md.
-->
<script lang="ts">
  /**
   * `steps` is how many marks the hand has moved, and `sweeps` how often it went all around.
   * `isSweeping` says whether its last move was such a sweep.
   */
  type Hand = { steps: number; sweeps: number; isSweeping: boolean };
  let { steps, sweeps, isSweeping }: Hand = $props();

  type Colour = [red: number, green: number, blue: number];

  const mix = (from: Colour, to: Colour, part: number): Colour => [
    from[0] + (to[0] - from[0]) * part,
    from[1] + (to[1] - from[1]) * part,
    from[2] + (to[2] - from[2]) * part,
  ];
  const css = (colour: Colour, alpha = 1) => `rgb(${colour.map(Math.round).join(' ')} / ${alpha})`;

  /** From 0 to 1 while `at` goes from `start` to `end`, without a visible corner at either side. */
  function smooth(start: number, end: number, at: number) {
    const part = Math.min(Math.max((at - start) / (end - start), 0), 1);
    return part * part * (3 - 2 * part);
  }

  const RADIANS = Math.PI / 180;

  /** Colours around the middle, one for every 5 degrees. 0 is at the top. */
  const around = (colourAt: (degrees: number) => string) =>
    `conic-gradient(${Array.from({ length: 73 }, (_, step) => colourAt(step * 5)).join(',')})`;

  // The light. All of this is drawn for a light at the top, and then turned to where the light is.
  /** Polished steel mirrors the light twice, on opposite sides. `slope` shifts it, as an edge does. */
  const steel = (slope: number) =>
    around((degrees) => {
      const shine = (0.5 + 0.5 * Math.cos(degrees * RADIANS * 2 + slope)) ** 2.2;
      return css(mix([25, 28, 33], [219, 224, 235], shine));
    });
  const beam = (degrees: number, narrow: number) => Math.abs(Math.cos(degrees * RADIANS)) ** narrow;
  const lacquer = around((degrees) => css(mix([3, 7, 16], [13, 28, 58], beam(degrees, 7))));
  /** Darkness over the engraving. It lets the cuts light up only where the light falls on them. */
  const shade = around((degrees) => css([3, 6, 15], 0.9 - 0.85 * beam(degrees, 4)));

  /** Gold is brown where it faces down, and nearly white where it faces the light. */
  const gold = (up: number) =>
    css(
      mix(
        mix([77, 43, 18], [237, 184, 107], smooth(-0.7, 0.35, up)),
        [255, 242, 209],
        smooth(0.3, 0.75, up),
      ),
    );
  const GOLD_STOPS = Array.from({ length: 9 }, (_, step) => ({
    at: step / 8,
    colour: gold(0.559 - 1.118 * (step / 8)),
  }));

  /** The twelve gold marks are cut like a roof, so each has a light and a dark side. */
  const HOURS = Array.from({ length: 12 }, (_, hour) => {
    const angle = hour * 30;
    const tilt = 0.913 * (0.25 * Math.cos(angle * RADIANS) - 0.5 * Math.sin(angle * RADIANS));
    return { angle, left: gold(-tilt), right: gold(tilt) };
  });
  const MINUTES = Array.from({ length: 60 }, (_, minute) => minute).filter((each) => each % 5);

  /**
   * The engraving: fine waves all around, as a machine cuts them that shakes the dial while it turns.
   * The same waves once more, half a wave further, make the woven pattern.
   */
  const WAVES = Array.from({ length: 12 }, (_, line) => {
    const points = Array.from({ length: 36 * 8 }, (_, step) => {
      const angle = (step / (36 * 8)) * 2 * Math.PI;
      const radius = 71.2 + line * 1.43 + 0.85 * Math.cos(angle * 36);
      return `${(radius * Math.sin(angle)).toFixed(2)},${(radius * Math.cos(angle)).toFixed(2)}`;
    });
    return `M${points.join('L')}Z`;
  }).join('');

  // The light follows the mouse a little, as if the watch was turned in the hand.
  const LIGHT_AT_REST = 48;
  let light = $state(LIGHT_AT_REST);
  function onpointermove({ pointerType, clientX }: PointerEvent) {
    // In whole degrees, so that a tiny move costs nothing.
    if (pointerType === 'mouse') {
      light = LIGHT_AT_REST + Math.round((clientX / innerWidth - 0.5) * 80);
    }
  }
</script>

<svelte:window {onpointermove} />

<div class="dial" aria-hidden="true">
  <div class="layer light" style:rotate="{light}deg">
    <div class="disc" style:--size="107.5%" style:background={steel(-0.9)}></div>
    <div class="disc" style:--size="106%" style:background={steel(-0.35)}></div>
    <div class="disc" style:--size="105%" style:background={steel(0)}></div>
    <div class="disc" style:--size="101.8%" style:background={steel(1.7)}></div>
    <div class="disc" style:--size="100%" style:background={lacquer}></div>
  </div>
  <div class="layer depth"></div>
  <svg class="layer" viewBox="-107.5 -107.5 215 215">
    <defs><path id="waves" d={WAVES} /></defs>
    <!-- The brushed ring of the case. pathLength makes the dashes count in degrees. -->
    <circle class="brushed light-lines" r="103.5" pathLength="360" />
    <circle class="brushed dark-lines" r="103.5" pathLength="360" />
    <use class="cut" href="#waves" />
    <use class="cut" href="#waves" transform="rotate(5)" />
  </svg>
  <div class="layer light shade" style:rotate="{light}deg" style:background={shade}></div>
  <svg class="layer" viewBox="-107.5 -107.5 215 215">
    <defs>
      <linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="39" y1="-78" x2="-39" y2="78">
        {#each GOLD_STOPS as { at, colour } (at)}<stop offset={at} stop-color={colour} />{/each}
      </linearGradient>
    </defs>
    <circle class="ring" r="70" />
    <circle class="ring" r="87.5" />
    {#each MINUTES as minute (minute)}
      <path class="minute" d="M0-93.5V-97" transform="rotate({minute * 6})" />
    {/each}
    {#each HOURS as { angle, left, right } (angle)}
      <g transform="rotate({angle})">
        <path d="M-.9-90H0V-97H-.9Z" fill={left} />
        <path d="M.9-90H0V-97H.9Z" fill={right} />
      </g>
    {/each}
  </svg>
  <div class={['layer turning', { sweeping: isSweeping }]} style:rotate="{steps * 6}deg">
    <!-- The trace of light that the hand leaves. A new one each time, so that it starts again. -->
    {#key sweeps}
      {#if sweeps > 0}<div class="layer trace"></div>{/if}
    {/key}
    <svg class="layer" viewBox="-107.5 -107.5 215 215">
      <path class="hand-shadow" d="M-1-71.5H2L1.2-96H.3Z" />
      <path d="M-.95-71.5H0V-96.4L-.25-96Z" fill={gold(0.5)} />
      <path d="M.95-71.5H0V-96.4L.25-96Z" fill={gold(-0.05)} />
    </svg>
  </div>
</div>

<style>
  .dial {
    position: absolute;
    top: 50%;
    left: 50%;
    translate: -50% -50%;
    width: calc(var(--dial) * 2.15);
    height: calc(var(--dial) * 2.15);
    border-radius: 50%;
    /* The shadow of the case on the ground. */
    box-shadow: 0 0.6rem 2.4rem 0.4rem #000;
    pointer-events: none;
    user-select: none;
    -webkit-user-select: none;
  }

  .layer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: 50%;
  }

  /* A disc as large as that part of the watch. 100% is the dial, and the case is around it. */
  .disc {
    position: absolute;
    inset: 0;
    margin: auto;
    width: calc(var(--size) / 1.075);
    height: calc(var(--size) / 1.075);
    border-radius: 50%;
  }

  .light {
    will-change: rotate;
    transition: rotate 0.9s cubic-bezier(0.2, 0.7, 0.2, 1);
  }

  /* Everything from here on is placed by its distance from the middle. closest-side is the edge of the
     case, and the dial ends at 93%. */
  .depth {
    background:
      /* The edge of the case throws a shadow on the dial. */
      radial-gradient(closest-side, #0000 88%, #000a 92.7%, #0000 93.2%),
      radial-gradient(closest-side, rgb(6 13 27 / 0.95), rgb(4 9 20 / 0.6) 32%, #0000 65%);
  }

  /* Two rows of fine lines that hardly ever meet, so that no pattern shows. They are dashes, because a
     gradient with that many colours took Safari's engine longer to draw than all the rest together. */
  .brushed {
    fill: none;
    stroke-width: 2.8;
  }

  .light-lines {
    stroke: #ffffff14;
    stroke-dasharray: 0.16 0.55;
  }

  .dark-lines {
    stroke: #00000029;
    stroke-dasharray: 0.14 0.39;
  }

  .cut {
    fill: none;
    stroke: #5b82c4;
    stroke-width: 0.42;
    opacity: 0.62;
  }

  .shade {
    mask: radial-gradient(closest-side, #0000 64.8%, #000 65.2% 81.3%, #0000 81.7%);
  }

  .ring {
    fill: none;
    stroke: url('#gold');
    stroke-width: 0.85;
  }

  .minute {
    stroke: #9ea8bd;
    stroke-width: 0.5;
  }

  .turning {
    will-change: rotate;
    /* Quick, a hair too far, and back: how a good watch hand moves. */
    transition: rotate 0.35s
      linear(0, 0.33, 0.63, 0.86, 1.02, 1.1, 1.12, 1.11, 1.08, 1.05, 1.02, 1, 0.995, 1);
  }

  /* All the way around takes longer, and ends softly. */
  .sweeping {
    transition: rotate 1.5s cubic-bezier(0.25, 0.6, 0.15, 1);
  }

  .hand-shadow {
    fill: #0009;
  }

  .trace {
    background: conic-gradient(
      from -90deg,
      #0000,
      rgb(242 168 87 / 0.1) 40deg,
      rgb(242 168 87 / 0.5) 90deg,
      #0000 90deg
    );
    mask: radial-gradient(closest-side, #0000 65%, #000 65.4% 81.2%, #0000 81.6%);
    opacity: 0;
    animation: fade 1.7s ease-in;
  }

  @keyframes fade {
    from {
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .light,
    .turning {
      transition: none;
    }

    .trace {
      display: none;
    }
  }

  /* With high contrast, Windows picks the colours. Then the watch is one clear circle and its hand. */
  @media (forced-colors: active) {
    .dial {
      border: 2px solid;
    }

    .layer:not(.turning, .turning svg) {
      display: none;
    }

    .turning path {
      fill: CanvasText;
    }
  }
</style>
