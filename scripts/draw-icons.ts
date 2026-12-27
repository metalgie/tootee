// Draws the icons of tootee, and puts them in public/. Run it after changing how the icon looks:
// `node scripts/draw-icons.ts`. The pictures are kept in git, so building tootee does not need this.
//
// There are two drawings, because one cannot do both. The large one is the watch itself: steel, blue
// lacquer, engraving, twelve gold marks and the hand. Below about 64 pixels that would be a grey smudge,
// so the small one, public/favicon.svg, keeps only the steel edge, the dial and the gold =.
import { readFile, writeFile } from 'node:fs/promises';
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
const waves = [71, 74, 77, 80, 83].map(wave).join('');

/** Polished steel mirrors the light twice, on opposite sides. */
const steel = (from: number) =>
  `conic-gradient(from ${from}deg, #dfe4ee, #59606c 14%, #1e2126 25%, #59606c 36%, #dfe4ee 50%,
    #59606c 64%, #1e2126 75%, #59606c 86%, #dfe4ee)`;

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
    <div class="disc" style="--size: 95%; background: ${steel(35)}"></div>
    <div class="disc" style="--size: 91%; background:
      radial-gradient(closest-side, #0000 90%, #0009 99%),
      radial-gradient(circle at 32% 18%, #234280, #10224a 45%, #060d1d 85%)"></div>
    <svg style="--size: 100%" viewBox="-100 -100 200 200">
      <defs>
        <linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="-32" x2="0" y2="32">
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
      <circle r="66" fill="none" stroke="url(#ring)" stroke-width="1.6" />
      ${around(12, (degrees) => `<path d="M-1.6-70h3.2v-15h-3.2z" fill="#eabf80" transform="rotate(${degrees})" />`)}
      <g transform="rotate(45)">
        <path class="shadow" d="M-2.4-62H4.4L2.4-86H-.4z" />
        <path d="M-3.2-62H0V-88z" fill="#fff0cd" />
        <path d="M3.2-62H0V-88z" fill="#c08a4a" />
      </g>
      <path class="shadow" d="M-34-19H34V-4H-34zM-34 10H34V25H-34z" />
      <path d="M-34-22H34V-7H-34zM-34 7H34V22H-34z" fill="url(#gold)" />
    </svg>
  </div>`;

const small = `<style>body { margin: 0 } svg { display: block; width: 100vw }</style>
  ${await readFile(new URL('favicon.svg', PUBLIC), 'utf8')}`;

const ICONS = [
  { name: 'icon-16.png', size: 16, drawing: small },
  { name: 'icon-32.png', size: 32, drawing: small },
  { name: 'icon-48.png', size: 48, drawing: small },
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
