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
      },
      // Or the plugin would add every icon of the manifest again.
      includeManifestIcons: false,
      manifest: {
        name: APP_NAME,
        short_name: APP_NAME,
        description: 'A free, beautiful calculator that works offline',
        display: 'standalone',
        // The colour of the page, so that opening the installed app does not flash white.
        theme_color: '#08090b',
        background_color: '#08090b',
        // Still plain placeholders.
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
});
