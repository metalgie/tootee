// A new version of tootee, in a real browser. Two real builds are served from one address, one after the
// other, as GitHub will do. The open window, the history and the new version must all come out right.
import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test as base, type BrowserContext, type Page } from '@playwright/test';
import { build } from 'vite';
import { answer, click, sum } from './page';

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

/** The place where tootee is served from. A test can put another version there, or break it. */
type Site = { address: string; serve: (version: string) => void; fail: (part?: RegExp) => void };

const test = base.extend<{ site: Site }, { versions: Record<'old' | 'new', string> }>({
  // Builds both versions once for all tests here. They only differ in what they say they are, but that
  // changes the code, so its file gets another name, as with every real change.
  versions: [
    // Playwright wants to see an object here, also when nothing is used from it.
    // eslint-disable-next-line no-empty-pattern
    async ({}, use, { project, workerIndex }) => {
      const make = async (version: string) => {
        const outDir = join(project.outputDir, `builds-${workerIndex}`, version);
        await build({
          logLevel: 'error',
          build: { outDir, emptyOutDir: true },
          plugins: [
            {
              name: 'say-which-version',
              transform: (code, id) =>
                id.endsWith('/src/main.ts')
                  ? `${code}\ndocument.documentElement.dataset.version = '${version}';`
                  : undefined,
            },
          ],
        });
        return outDir;
      };
      await use({ old: await make('old'), new: await make('new') });
    },
    { scope: 'worker' },
  ],

  site: async ({ versions }, use) => {
    let folder = versions.old;
    let broken: RegExp | undefined;
    const server: Server = createServer((request, response) => {
      const path = new URL(request.url ?? '/', 'http://localhost').pathname;
      const file = path.replace(/^\/tootee\//, '').replace(/^$/, 'index.html');
      if (broken?.test(file)) {
        response.writeHead(503).end();
        return;
      }
      readFile(join(folder, file)).then(
        // GitHub Pages lets browsers keep each file for ten minutes, too.
        (content) =>
          response
            .writeHead(200, {
              'content-type': TYPES[extname(file)] ?? 'text/plain',
              'cache-control': 'max-age=600',
            })
            .end(content),
        () => response.writeHead(404).end(),
      );
    });
    await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
    await use({
      address: `http://localhost:${(server.address() as AddressInfo).port}/tootee/`,
      serve: (version) => (folder = version),
      fail: (part) => (broken = part),
    });
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  },
});

const versionOf = (page: Page) => page.locator('html');
const pastSums = (page: Page) =>
  page.getByRole('region', { name: 'History' }).getByRole('listitem');

/** Opens tootee and waits until its copy for offline use is complete. */
async function open(context: BrowserContext, site: Site) {
  const page = await context.newPage();
  await page.goto(site.address);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  return page;
}

/**
 * Opens tootee after every window was closed. A person takes longer for that than a test, so this tries
 * again if the browser is not done yet with changing over.
 */
async function openNew(context: BrowserContext, site: Site) {
  const page = await context.newPage();
  await expect(async () => {
    await page.goto('about:blank');
    await page.goto(site.address);
    await expect(versionOf(page)).toHaveAttribute('data-version', 'new', { timeout: 500 });
  }).toPass({ timeout: 5000 });
  return page;
}

/** What the browser does by itself when tootee is opened: it looks whether there is a new version. */
const lookForUpdate = (page: Page) =>
  page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    // Notices it in two ways, because an update that fails quickly is gone again after a moment.
    let found = registration.installing;
    registration.addEventListener('updatefound', () => (found = registration.installing), {
      once: true,
    });
    await registration.update().catch(() => undefined);
    found ??= registration.installing;
    if (!found) return registration.waiting ? 'waiting' : 'nothing new';
    await new Promise<void>((resolve) => {
      const check = () => found?.state !== 'installing' && resolve();
      found?.addEventListener('statechange', check);
      check();
    });
    return registration.waiting ? 'waiting' : 'failed';
  });

test('a new version leaves the open window alone, keeps the history, and is there after reopening', async ({
  context,
  site,
  versions,
}) => {
  const page = await open(context, site);
  await expect(versionOf(page)).toHaveAttribute('data-version', 'old');
  await click(page, '0.1+0.2=C6×7');

  site.serve(versions.new);
  expect(await lookForUpdate(page)).toBe('waiting');

  // The sum that was being typed is still there, and goes on.
  await expect(sum(page)).toHaveText('6×7');
  await click(page, '=');
  await expect(answer(page)).toHaveText('42');
  // Loading it again, or opening a second window, does not bring half of the new version either.
  const second = await context.newPage();
  await second.goto(site.address);
  await page.reload();
  for (const each of [page, second]) {
    await expect(versionOf(each)).toHaveAttribute('data-version', 'old');
    await expect(answer(each)).toHaveText('42');
  }

  await page.close();
  await second.close();
  const reopened = await openNew(context, site);
  await expect(pastSums(reopened)).toHaveText(['6×7 = 42', '0.1+0.2 = 0.3']);
  await click(reopened, '×2=');
  await expect(answer(reopened)).toHaveText('84');

  // The new version is complete as well: it opens with the internet off.
  await context.setOffline(true);
  await reopened.reload();
  await expect(versionOf(reopened)).toHaveAttribute('data-version', 'new');
  await expect(answer(reopened)).toHaveText('84');
});

test('an update that breaks off halfway changes nothing, and the next try works', async ({
  context,
  site,
  versions,
}) => {
  const page = await open(context, site);
  await click(page, '0.1+0.2=');

  // Some files of the new version arrive, but not its code.
  site.serve(versions.new);
  site.fail(/^assets\/.*\.js$/);
  expect(await lookForUpdate(page)).toBe('failed');

  await page.close();
  await context.setOffline(true);
  const reopened = await context.newPage();
  await reopened.goto(site.address);
  await expect(versionOf(reopened)).toHaveAttribute('data-version', 'old');
  await expect(answer(reopened)).toHaveText('0.3');
  await click(reopened, 'C1+1=');
  await expect(answer(reopened)).toHaveText('2');

  await context.setOffline(false);
  site.fail();
  expect(await lookForUpdate(reopened)).toBe('waiting');
  await reopened.close();
  const last = await openNew(context, site);
  await expect(pastSums(last)).toHaveText(['1+1 = 2', '0.1+0.2 = 0.3']);
});
