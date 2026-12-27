// Turns each design into one file that opens with a double-click: the code, the looks and the fonts
// are all inside it. Run `node designs/build.mjs`, or name some: `node designs/build.mjs moon silk`.
// The result goes to design-options/, which is not part of the repository or of the published page.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'design-options');
const TITLES = {
  watch: 'tootee: The watch',
  moon: 'tootee: Moonlit water',
  stone: 'tootee: Carved stone',
  silk: 'tootee: Silk',
};
const FONTS = ['jost', 'gilda-display', 'cinzel', 'julius-sans-one'];

const chosen = process.argv.slice(2);
mkdirSync(join(out, 'font-licences'), { recursive: true });

await Promise.all(
  Object.entries(TITLES)
    .filter(([name]) => chosen.length === 0 || chosen.includes(name))
    .map(async ([name, title]) => {
      const result = await build({
        configFile: false,
        root: here,
        logLevel: 'warn',
        plugins: [svelte({ configFile: join(here, '..', 'svelte.config.js') })],
        build: {
          write: false,
          target: 'es2023',
          assetsInlineLimit: 1e9,
          cssCodeSplit: false,
          rolldownOptions: { input: join(here, name, 'main.ts'), output: { format: 'iife' } },
        },
      });
      const { output } = Array.isArray(result) ? result[0] : result;
      const js = output.find((file) => file.type === 'chunk').code;
      const css = output.find((file) => file.fileName.endsWith('.css')).source;
      // The rule in the head makes the browser refuse everything from outside this file.
      const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:"
    />
    <title>${title}</title>
    <!-- prettier-ignore -->
    <style>${css}</style>
  </head>
  <body>
    <div id="app"></div>
    <!-- prettier-ignore -->
    <script>${js.replaceAll('</script', '<\\/script')}</script>
  </body>
</html>
`;
      writeFileSync(join(out, `${name}.html`), html);
      console.log(`${name}.html ${Math.round(html.length / 1024)} KB`);
    }),
);

if (existsSync(join(here, 'start.html'))) cpSync(join(here, 'start.html'), join(out, 'index.html'));
for (const font of FONTS) {
  cpSync(join(here, 'fonts', `${font}-LICENSE.txt`), join(out, 'font-licences', `${font}.txt`));
}
