// Vite turns the source code into the web page. Vitest, the test runner, reads this file too.
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages serves the page from metalgie.github.io/tootee/, not from the top of the site.
  base: '/tootee/',
  plugins: [svelte()],
  test: { include: ['src/**/*.test.ts'] },
});
