// Vite turns the source code into the web page. Vitest, the test runner, reads this file too.
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { APP_NAME } from './src/app-info';

export default defineConfig({
  // GitHub Pages serves the page from metalgie.github.io/tootee/, not from the top of the site.
  base: '/tootee/',
  plugins: [
    svelte(),
    // Makes the page installable, and adds a "service worker": a small script the browser keeps,
    // which stores a copy of the page's files on the first visit and opens them from then on.
    VitePWA({
      injectRegister: 'script-defer',
      // A new version waits until every tootee window is closed, so it never interrupts a sum.
      registerType: 'prompt',
      // Which files it keeps for offline use. The largest icons are left out: they are three times as
      // heavy as the rest together, and a browser only asks for them while it is installing.
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
        globIgnores: ['**/*-512.png'],
        // Also counts the window of the very first visit. Without this, a new version would not wait
        // for that one to close.
        clientsClaim: true,
      },
      // Or the plugin would add every icon of the manifest again.
      includeManifestIcons: false,
      manifest: {
        // How a browser recognises the app once it is installed. Never change it: people who have tootee
        // would then have an old app that no longer updates.
        id: '/tootee/',
        name: APP_NAME,
        short_name: APP_NAME,
        description: 'A free, beautiful calculator that works offline',
        lang: 'en',
        dir: 'ltr',
        display: 'standalone',
        // The colour of the page, so that opening the installed app does not flash white.
        theme_color: '#08090b',
        background_color: '#08090b',
        // scripts/draw-icons.ts draws them. Windows shrinks one of them for the taskbar.
        icons: [
          ...[192, 512].map((size) => ({
            src: `icon-${size}.png`,
            sizes: `${size}x${size}`,
            type: 'image/png',
          })),
          // Android cuts a circle or another shape out of this one.
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
});
