<!-- A paper elephant. Its trunk is worked out from a few angles, so that it can take any pose. -->
<script lang="ts">
  import { wantsCalm } from '../shared/fit';

  /** `breath` goes from 0 to 1: how much air the elephant has taken in while a sum gets longer. */
  let { breath }: { breath: number } = $props();

  // How the trunk is bent at its root, at a third, at two thirds and at the tip. 0 points to the right,
  // 90 straight down and -90 straight up. `bell` is how wide the tip opens.
  type Pose = {
    bend: number[];
    ear: number;
    lean: number;
    lid: number;
    bell: number;
    puff: number;
  };
  const REST: Pose = { bend: [62, 96, 62, -38], ear: 0, lean: 0, lid: 0, bell: 0, puff: 0 };
  const FULL: Pose = { bend: [40, 104, 176, 268], ear: 7, lean: -5, lid: 0.25, bell: 0, puff: 1 };
  const TOOT: Pose = { bend: [4, -58, -84, -40], ear: -22, lean: 5, lid: 1, bell: 1, puff: 0.2 };
  const PROUD: Pose = { bend: [18, -30, -78, -34], ear: -6, lean: 1, lid: 0, bell: 0.35, puff: 0 };
  const SAD: Pose = { bend: [80, 92, 94, 108], ear: 15, lean: -3, lid: 0.55, bell: 0, puff: 0 };

  const mix = (a: number, b: number, much: number) => a + (b - a) * much;
  const between = (a: Pose, b: Pose, much: number): Pose => ({
    bend: a.bend.map((angle, index) => mix(angle, b.bend[index] ?? 0, much)),
    ear: mix(a.ear, b.ear, much),
    lean: mix(a.lean, b.lean, much),
    lid: mix(a.lid, b.lid, much),
    bell: mix(a.bell, b.bell, much),
    puff: mix(a.puff, b.puff, much),
  });

  let mood = $state<'waiting' | 'proud' | 'sad'>('waiting');
  let pose = $state.raw<Pose>(REST);
  let timer: ReturnType<typeof setInterval> | undefined;

  const goal = () =>
    mood === 'proud' ? PROUD : mood === 'sad' ? SAD : between(REST, FULL, Math.min(breath, 1));

  /**
   * Plays a row of poses the way puppet films are made: twelve pictures each second, and nothing in
   * between. That gives the paper its charm, and it leaves the computer almost nothing to do.
   */
  function play(poses: Pose[]) {
    clearInterval(timer);
    const row = [...poses];
    if (wantsCalm.matches) {
      pose = goal();
      return;
    }
    timer = setInterval(() => {
      pose = row.shift() ?? goal();
      if (row.length === 0) clearInterval(timer);
    }, 83);
  }

  export function sniff() {
    mood = 'waiting';
    const next = goal();
    play([
      between(pose, { ...next, ear: next.ear - 12 }, 0.7),
      { ...next, ear: next.ear + 5 },
      next,
    ]);
  }

  export function toot() {
    mood = 'proud';
    const deep = between(pose, FULL, 0.6);
    const wobble = { ...TOOT, bend: [0, -64, -78, -52], ear: -10 };
    const bigger = { ...TOOT, ear: -28, lean: 7 };
    play([
      deep,
      bigger,
      TOOT,
      wobble,
      bigger,
      wobble,
      TOOT,
      wobble,
      between(TOOT, PROUD, 0.6),
      PROUD,
    ]);
  }

  export function sigh() {
    mood = 'sad';
    const left = { ...SAD, lean: -7, ear: 20 };
    const right = { ...SAD, lean: 1, ear: 10 };
    play([between(pose, SAD, 0.6), left, left, right, right, left, SAD]);
  }

  export function relax() {
    mood = 'waiting';
    play([between(pose, goal(), 0.6), goal()]);
  }

  export function settle() {
    mood = 'proud';
    pose = PROUD;
  }

  const STEPS = 22;
  const LONG = 236;
  const ROOT = { x: 338, y: 262 };

  /** The middle line of the trunk, with how wide it is at each point. */
  const spine = $derived.by(() => {
    let { x, y } = ROOT;
    return Array.from({ length: STEPS + 1 }, (_, step) => {
      const s = step / STEPS;
      const part = Math.min(Math.floor(s * 3), 2);
      const inPart = s * 3 - part;
      const smooth = inPart * inPart * (3 - 2 * inPart);
      const angle = mix(pose.bend[part] ?? 0, pose.bend[part + 1] ?? 0, smooth) * (Math.PI / 180);
      const wide = mix(47, 17, Math.pow(s, 0.8)) + pose.bell * 17 * Math.pow(s, 7);
      const here = { x, y, nx: -Math.sin(angle), ny: Math.cos(angle), wide };
      x += (Math.cos(angle) * LONG) / STEPS;
      y += (Math.sin(angle) * LONG) / STEPS;
      return here;
    });
  });

  const point = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const trunk = $derived.by(() => {
    const one = spine.map(({ x, y, nx, ny, wide }) => point(x - nx * wide, y - ny * wide));
    const other = spine.map(({ x, y, nx, ny, wide }) => point(x + nx * wide, y + ny * wide));
    return `M${one.join('L')}L${other.reverse().join('L')}Z`;
  });
  /** Strips of darker paper across the trunk. */
  const strips = $derived(
    [6, 9, 12, 15, 18].map((step) => {
      const here = spine[step];
      if (!here) return '';
      const { x, y, nx, ny, wide } = here;
      const [half, bow] = [wide * 0.62, wide * 0.22];
      return `M${point(x - nx * wide, y - ny * wide)}Q${point(x - nx * half * 0.4 + ny * bow, y - ny * half * 0.4 - nx * bow)} ${point(x + nx * half * 0.3, y + ny * half * 0.3)}`;
    }),
  );
  const tip = $derived(spine[STEPS] ?? { x: 0, y: 0, nx: 0, ny: 1, wide: 17 });

  $effect(() => () => clearInterval(timer));
</script>

<svg class="elephant" viewBox="0 -40 600 620" aria-hidden="true">
  <!-- The box it sits on. -->
  <g class="sheet">
    <path fill="#8a1f5f" d="M62 512 438 506l14 74H48z" />
    <path
      fill="#fff4dc"
      d="m74 524 24 0 -8 44H62zM146 522h28l-2 45h-32zM222 521h28l4 45h-32zM298 519h28l10 45h-32zM374 517h28l18 45h-34z"
    />
    <path fill="#e23f2b" d="m44 498 410-7 4 24-418 7z" />
  </g>

  <g style:transform="rotate({pose.lean * 0.45}deg)" style:transform-origin="240px 500px">
    <!-- Tail, back and belly. -->
    <g class="sheet">
      <path fill="#2b55b3" d="M92 418c-44-8-60-44-46-78l13 5c-8 25 6 46 40 54z" />
      <path fill="#e23f2b" d="m36 318 34 4-3 34-18-10-17 6z" />
    </g>
    <path
      class="sheet"
      fill="#3f74dc"
      d="M92 470C62 372 92 262 186 228c92-32 184 18 204 118 10 54 2 104-14 146-90 12-196 12-262 6-10-6-18-16-22-28z"
    />
    <path fill="#5b8cf0" d="M212 494c-22-70 0-146 66-154 62-6 92 74 76 150-46 6-96 8-142 4z" />
    <!-- Feet, with their soles to the front. -->
    <g class="sheet">
      <path fill="#2f62c9" d="M112 506c-14-52 16-88 58-86 44 2 66 40 56 86z" />
      <ellipse fill="#ffb0b8" cx="168" cy="476" rx="35" ry="33" />
      <path
        fill="#fff4dc"
        d="M134 446q8-15 20-12l-6 14zM160 432q11-7 20 0l-4 13h-12zM188 435q12 0 17 13l-13 3z"
      />
    </g>
    <g class="sheet">
      <path fill="#2f62c9" d="M284 502c-12-52 16-86 56-84 42 2 62 38 54 82z" />
      <ellipse fill="#ffb0b8" cx="338" cy="473" rx="34" ry="32" />
      <path
        fill="#fff4dc"
        d="M305 444q8-15 20-12l-6 14zM330 430q11-7 20 0l-4 13h-12zM357 433q12 0 17 13l-13 3z"
      />
    </g>

    <g style:transform="rotate({pose.lean}deg)" style:transform-origin="250px 330px">
      <!-- The ear flaps from where it joins the head. -->
      <g style:transform="rotate({pose.ear}deg)" style:transform-origin="226px 190px">
        <path
          class="sheet"
          fill="#2f62c9"
          d="M236 112C176 56 72 66 48 146c-22 76 22 158 92 166 52 6 92-28 104-74z"
        />
        <path
          fill="#ff9fb0"
          d="M218 132c-46-38-118-30-136 28-16 56 16 112 64 118 40 4 70-24 80-60z"
        />
        <path fill="#ff8198" d="M206 164c-28-20-70-14-82 20-10 32 8 62 34 66 26 2 46-18 52-42z" />
      </g>

      <!-- The hat stands behind the head, so that its edge is hidden. -->
      <g
        class="sheet"
        style:transform="rotate({pose.ear * -0.5}deg)"
        style:transform-origin="290px 90px"
      >
        <path fill="#fff4dc" d="m236 108 40-128 78 104c-30 24-78 34-118 24z" />
        <path
          fill="#0f8d7c"
          d="m264 18 9-30 21 28q-14 6-30 2zM250 64l8-27q26 4 50-8l17 22q-34 20-75 13zM238 102l6-20q48 6 92-22l14 18q-50 32-112 24z"
        />
        <path fill="#e23f2b" d="m277-38 7 13 15-3-7 13 9 12-15-1-8 13-5-14-15-4 13-8z" />
      </g>

      <path
        class="sheet"
        fill="#4c82ea"
        d="M196 218C184 132 238 78 306 84c66 6 104 60 98 126-6 70-54 112-112 108-54-4-88-40-96-100z"
      />
      <!-- The mouth is only seen while the trunk is up. -->
      <path fill="#8a1f5f" d="M286 296c22 12 54 8 70-14 4 30-14 46-34 46-20 0-34-14-36-32z" />
      <path class="sheet" fill="#fff4dc" d="M300 284c4 32 30 50 62 40-22-6-34-22-36-46z" />

      <path
        class="sheet"
        fill="#4c82ea"
        d={trunk}
        stroke="#4c82ea"
        stroke-width="3"
        stroke-linejoin="round"
      />
      <circle fill="#4c82ea" cx={ROOT.x - 8} cy={ROOT.y - 8} r="50" />
      {#each strips as strip, index (index)}
        <path d={strip} fill="none" stroke="#2f62c9" stroke-width="5" stroke-linecap="round" />
      {/each}
      <ellipse
        fill="#8a1f5f"
        cx={tip.x}
        cy={tip.y}
        rx={5 + pose.bell * 6}
        ry={tip.wide * 0.82}
        transform="rotate({Math.atan2(-tip.nx, tip.ny) * (180 / Math.PI)} {tip.x} {tip.y})"
      />

      <!-- Cheek, eye and eyebrow. -->
      <circle fill="#ff8198" cx="262" cy="258" r={21 + pose.puff * 13} />
      <ellipse fill="#fff4dc" cx="296" cy="182" rx="23" ry="26" />
      <ellipse fill="#3a1240" cx="302" cy={184 + pose.lid * 2} rx="13" ry="16" />
      <circle fill="#fff4dc" cx="307" cy="177" r="5" />
      {#if pose.lid > 0.05}
        <path
          fill="#3f74dc"
          d="M268 152h56v{(6 + pose.lid * 44).toFixed(1)}q-28 {(10 + pose.lid * 6).toFixed(
            1,
          )}-56 0z"
        />
      {/if}
      {#if pose.lid > 0.9}
        <path
          fill="none"
          stroke="#3a1240"
          stroke-width="6"
          stroke-linecap="round"
          d="M276 192q20 16 42-2"
        />
      {/if}
      <path
        fill="none"
        stroke="#2b55b3"
        stroke-width="8"
        stroke-linecap="round"
        d={mood === 'sad' ? 'M270 146q20-16 44-20' : 'M272 138q20-16 44-4'}
      />
    </g>

    <!-- A bow, because it is a party. -->
    <g class="sheet">
      <path
        fill="#e23f2b"
        d="M250 344c-28-22-54-26-62-14-8 14-2 42 10 52 12 8 34-6 54-24zM262 344c26-24 50-30 60-18 8 12 6 42-6 52-12 8-34-6-54-20z"
      />
      <circle fill="#ffcf3f" cx="256" cy="351" r="15" />
    </g>
  </g>
</svg>

<style>
  svg {
    display: block;
    overflow: visible;
  }

  /* Each sheet of paper lies a little above the one behind it. */
  .sheet {
    filter: drop-shadow(0 3px 2px #3a124059);
  }
</style>
