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
      manifest: {
        name: APP_NAME,
        short_name: APP_NAME,
        description: 'A free, beautiful calculator that works offline',
        display: 'standalone',
        // Plain placeholders, like the icons, until the design is picked.
        theme_color: '#333333',
        background_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
});
