// Draws the icons of tootee, and puts them in public/. Run it after changing how the icon looks:
// `node scripts/draw-icons.ts`. The pictures are kept in git, so building tootee does not need this.
//
// Windows makes the small icon for the taskbar itself, by shrinking the large one. So the = is large and
// the steel edge is wide: those two are what is left at 16 pixels. The tab of a browser is the only place
// that gets a drawing of its own, public/favicon.svg, which is sharp at that size.
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const PUBLIC = new URL('../public/', import.meta.url);
/** The colour around tootee, the same as in src/page.css. */
const GROUND = '#08090b';

/** Evenly spread around the middle, `count` times. */
const around = (count: number, draw: (degrees: number) => string) =>
  Array.from({ length: count }, (_, index) => draw((index * 360) / count)).join('');

/** The engraving of the dial: waves all around, coarser than on the page so that they still show. */
const wave = (radius: number) => {
  const points = Array.from({ length: 24 * 8 }, (_, step) => {
    const angle = (step / (24 * 8)) * 2 * Math.PI;
    const away = radius + 1.1 * Math.cos(angle * 24);
    return `${(away * Math.sin(angle)).toFixed(2)},${(away * Math.cos(angle)).toFixed(2)}`;
  });
  return `<path d="M${points.join('L')}Z"/>`;
};
const waves = [72, 75, 78, 81, 84].map(wave).join('');

/** Polished steel mirrors the light twice, on opposite sides. */
const steel = (from: number) =>
  `conic-gradient(from ${from}deg, #e6eaf2, #7b8391 14%, #454b57 25%, #7b8391 36%, #e6eaf2 50%,
    #7b8391 64%, #454b57 75%, #7b8391 86%, #e6eaf2)`;

/**
 * The large drawing. `share` is how much of the picture the watch fills, and `ground` is what is around
 * it. 100 in the drawing is the edge of the case.
 */
const watch = (share: number, ground: string) => `
  <style>
    html, body { margin: 0; height: 100%; background: ${ground}; }
    .watch { position: fixed; inset: 0; margin: auto; width: ${share * 100}vw; height: ${share * 100}vw; }
    .disc, svg { position: absolute; inset: 0; margin: auto; width: var(--size); height: var(--size); }
    .disc { border-radius: 50%; }
    .shadow { fill: #000b; filter: blur(1.6px); }
  </style>
  <div class="watch">
    <div class="disc" style="--size: 100%; background: ${steel(-45)}"></div>
    <div class="disc" style="--size: 94%; background: ${steel(35)}"></div>
    <div class="disc" style="--size: 89%; background:
      radial-gradient(closest-side, #0000 90%, #0009 99%),
      radial-gradient(circle at 32% 18%, #234280, #10224a 45%, #060d1d 85%)"></div>
    <svg style="--size: 100%" viewBox="-100 -100 200 200">
      <defs>
        <linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="-35" x2="0" y2="35">
          <stop offset="0" stop-color="#fff0cd" />
          <stop offset="0.5" stop-color="#eabf80" />
          <stop offset="1" stop-color="#bf8a4c" />
        </linearGradient>
        <linearGradient id="ring" gradientUnits="userSpaceOnUse" x1="-50" y1="-80" x2="50" y2="80">
          <stop offset="0" stop-color="#ffe9bd" />
          <stop offset="0.5" stop-color="#c99556" />
          <stop offset="1" stop-color="#7b5128" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="#7ba2e6" stroke-width="0.8" opacity="0.42">
        ${waves}<g transform="rotate(7.5)">${waves}</g>
      </g>
      <circle r="67" fill="none" stroke="url(#ring)" stroke-width="1.6" />
      ${around(12, (degrees) => `<path d="M-2-71h4v-14h-4z" fill="#eabf80" transform="rotate(${degrees})" />`)}
      <g transform="rotate(45)">
        <path class="shadow" d="M-3-63H5.4L2.6-85H-.4z" />
        <path d="M-4-63H0V-87z" fill="#fff0cd" />
        <path d="M4-63H0V-87z" fill="#c08a4a" />
      </g>
      <path class="shadow" d="M-46-31H46V-8H-46zM-46 15H46V38H-46z" />
      <path d="M-46-34.5H46V-11.5H-46zM-46 11.5H46V34.5H-46z" fill="url(#gold)" />
    </svg>
  </div>`;

const ICONS = [
  { name: 'icon-192.png', size: 192, drawing: watch(1, 'transparent') },
  { name: 'icon-512.png', size: 512, drawing: watch(1, 'transparent') },
  // Android cuts its own shape out of this one. Only a circle of 80% is sure to stay.
  { name: 'icon-maskable-512.png', size: 512, drawing: watch(0.78, GROUND) },
  // An iPhone rounds the corners itself, and turns see-through parts black.
  { name: 'apple-touch-icon.png', size: 180, drawing: watch(0.86, GROUND) },
];

const browser = await chromium.launch();
for (const { name, size, drawing } of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(drawing);
  await writeFile(new URL(name, PUBLIC), await page.screenshot({ omitBackground: true }));
  await page.close();
}
await browser.close();
