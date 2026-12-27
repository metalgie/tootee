<!--
  The watch behind the sum: a steel case and a midnight-blue dial.
  It is only a picture, so screen readers skip it. The texts on it are in App.svelte.
-->
<script lang="ts">
  type Colour = [red: number, green: number, blue: number];

  const mix = (from: Colour, to: Colour, part: number): Colour => [
    from[0] + (to[0] - from[0]) * part,
    from[1] + (to[1] - from[1]) * part,
    from[2] + (to[2] - from[2]) * part,
  ];
  const css = (colour: Colour, alpha = 1) => `rgb(${colour.map(Math.round).join(' ')} / ${alpha})`;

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

  @media (prefers-reduced-motion: reduce) {
    .light {
      transition: none;
    }
  }
</style>
