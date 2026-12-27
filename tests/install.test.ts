// Installing tootee, and what it keeps on the device to open without internet.
import { expect, test, type Page } from '@playwright/test';
import { APP_NAME } from '../src/app-info';
import AxeBuilder from '@axe-core/playwright';
import { answer, click, placesOf, placesOfButtons, sum } from './page';

const install = (page: Page) => page.getByRole('button', { name: 'Install tootee' });

test('what it stores for offline use is small, and has no picture only installing needs', async ({
  page,
}) => {
  await page.goto('./');
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  const stored = await page.evaluate(async () => {
    const sizes: Record<string, number> = {};
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const file = await (await cache.match(request))?.blob();
        sizes[new URL(request.url).pathname] = file?.size ?? 0;
      }
    }
    return sizes;
  });
  const names = Object.keys(stored);
  expect(names).toContain('/tootee/favicon.svg');
  expect(names).toContain('/tootee/icon-192.png');
  expect(names.filter((name) => name.includes('512'))).toEqual([]);
  // Millions of people may open tootee, and GitHub gives the page away for free.
  expect(Object.values(stored).reduce((sum, size) => sum + size, 0)).toBeLessThan(200_000);
});

test('the browser finds nothing wrong, and offers to install it', async ({
  playwright,
  baseURL,
}, testInfo) => {
  // On Windows, the whole browser with a new profile tries an empty Windows password once, to see if
  // the account has none. Windows counts that as a wrong password, and ten in ten minutes can lock the
  // account. So this runs only on GitHub, which uses Linux. The cut-down browser never does it.
  test.skip(!process.env.GITHUB_ACTIONS, 'the whole browser runs only on GitHub');
  // The whole browser. The cut-down one that the other tests use says that anything can be installed.
  // Also a profile of its own, on disk: tests run in private windows, and those never offer this.
  const context = await playwright.chromium.launchPersistentContext(
    testInfo.outputPath('profile'),
    {
      channel: 'chromium',
      baseURL,
    },
  );
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.addEventListener('beforeinstallprompt', () => {
      document.documentElement.dataset.offered = 'yes';
    });
  });
  const devtools = await context.newCDPSession(page);
  // Something that cannot be installed, to prove that the browser really checks.
  await page.goto('./icon-192.png');
  const refused = await devtools.send('Page.getInstallabilityErrors');
  expect(refused.installabilityErrors).not.toEqual([]);

  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-offered', 'yes');
  expect(await devtools.send('Page.getInstallabilityErrors')).toEqual({ installabilityErrors: [] });
  expect((await devtools.send('Page.getAppManifest')).errors).toEqual([]);
  await expect(install(page)).toBeVisible();
  await context.close();
});

test('the installed app has its name, its own window and an icon for every place', async ({
  page,
}) => {
  await page.goto('./');
  const { manifest, icons } = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) throw new Error('the page does not mention its manifest');
    const manifest = await (await fetch(link.href)).json();
    /** Loads and measures a picture, so that a missing file or a wrong size is noticed. */
    const measure = async (src: string, from: string) => {
      const image = new Image();
      image.src = new URL(src, from).href;
      await image.decode();
      const { naturalWidth: width, naturalHeight: height } = image;
      const pen = new OffscreenCanvas(width, height).getContext('2d');
      pen?.drawImage(image, 0, 0);
      const corner = pen?.getImageData(0, 0, 1, 1).data[3] === 255 ? 'filled' : 'see-through';
      return `${width}x${height} ${corner}`;
    };
    const icons: Record<string, string> = {};
    for (const { src, sizes, purpose = 'any' } of manifest.icons) {
      icons[`${purpose} ${sizes}`] = await measure(src, link.href);
    }
    for (const { rel, href } of document.querySelectorAll<HTMLLinkElement>('link[rel*="icon"]')) {
      icons[rel] = await measure(href, document.baseURI);
    }
    return { manifest, icons };
  });
  expect(manifest).toMatchObject({
    // The browser recognises an installed app by its id. Another one would be another app.
    id: '/tootee/',
    name: APP_NAME,
    short_name: APP_NAME,
    start_url: '/tootee/',
    scope: '/tootee/',
    display: 'standalone',
    lang: 'en',
    dir: 'ltr',
  });
  expect(manifest.description).toContain('calculator');
  expect(icons).toEqual({
    'any 192x192': '192x192 see-through',
    'any 512x512': '512x512 see-through',
    // Android and iPhone cut their own shape out of these, so they may have no see-through corners.
    'maskable 512x512': '512x512 filled',
    'apple-touch-icon': '180x180 filled',
    icon: expect.stringContaining('see-through'),
  });
});

test('it is dark from the first moment, before anything else has arrived', async ({
  page,
  baseURL,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  // Nothing but the page itself arrives.
  await page.route('**/*', (route) =>
    route.request().url() === baseURL ? route.continue() : null,
  );
  await page.goto('./', { waitUntil: 'commit' });
  await page.locator('#app').waitFor({ state: 'attached' });
  const { ground, theme } = await page.evaluate(() => ({
    ground: getComputedStyle(document.documentElement).backgroundColor,
    theme: document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content,
  }));
  expect(ground).toBe('rgb(8, 9, 11)');
  expect(theme).toBe('#08090b');
});

test('with the internet off, nothing is missing, not even an icon', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await context.setOffline(true);
  const reopened = await context.newPage();
  await page.close();
  const missing: string[] = [];
  reopened.on('requestfailed', (request) => missing.push(request.url()));
  await reopened.goto('./');
  await click(reopened, '1÷3=');
  await expect(answer(reopened)).toHaveText('≈0.333333333333333');
  // Everything that the page names: the font, its icons and the manifest, with the icon in there.
  const loaded = await reopened.evaluate(async () => {
    const links = [...document.querySelectorAll<HTMLLinkElement>('link[href]')];
    const files = [...links.map(({ href }) => href), new URL('icon-192.png', location.href).href];
    return Promise.all(files.map(async (file) => (await fetch(file)).ok));
  });
  expect(loaded).toHaveLength(6);
  expect(loaded.every(Boolean)).toBe(true);
  expect(missing).toEqual([]);
});

test.describe('the Install button', () => {
  /** Lets the page think that the browser offers to install it, and counts how often it asks for that. */
  const offer = (page: Page) =>
    page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true });
      const prompt = () => {
        document.body.dataset.asked = `${Number(document.body.dataset.asked ?? 0) + 1}`;
        return Promise.resolve({ outcome: 'dismissed' });
      };
      window.dispatchEvent(Object.assign(event, { prompt }));
    });

  test('is only there while the browser offers it', async ({ page }) => {
    await page.goto('./');
    await expect(install(page)).toHaveCount(0);
    await offer(page);
    await install(page).click();
    await expect(page.locator('body')).toHaveAttribute('data-asked', '1');
    // An offer can be used once. If the person says no, the browser may offer it again later.
    await expect(install(page)).toHaveCount(0);
    await offer(page);
    await expect(install(page)).toBeVisible();
    // The person installed it with the browser's own button.
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    await expect(install(page)).toHaveCount(0);
  });

  test('works with the keyboard, and typing goes on after it', async ({ page }) => {
    await page.goto('./');
    await page.keyboard.type('1+');
    await offer(page);
    await install(page).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('body')).toHaveAttribute('data-asked', '1');
    await expect(page.locator('.field')).toBeFocused();
    await page.keyboard.type('2=');
    await expect(sum(page)).toHaveText('1+2');
    await expect(answer(page)).toHaveText('3');
  });

  for (const { width, height, letters = 16 } of [
    { width: 320, height: 568 },
    { width: 320, height: 568, letters: 32 },
    { width: 390, height: 844 },
    { width: 390, height: 844, letters: 32 },
    // The smallest window that Windows gives an installed app or a browser is about 500 wide.
    { width: 486, height: 400 },
    { width: 640, height: 400 },
    { width: 1000, height: 600 },
    { width: 1280, height: 800 },
    { width: 1920, height: 1080 },
  ]) {
    test(`moves and covers nothing, screen of ${width} by ${height}, letters of ${letters}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto('./');
      await page.addStyleTag({ content: `html { font-size: ${letters}px }` });
      const everything = () =>
        Promise.all([placesOfButtons(page), placesOf(page.locator('h1, .dial, .sum, .history'))]);
      const before = await everything();
      await offer(page);
      await expect(install(page)).toBeVisible();
      expect(await everything()).toEqual(before);
      const { apart, inside, target } = await install(page).evaluate((button) => {
        const range = document.createRange();
        range.selectNodeContents(button);
        const text = range.getBoundingClientRect();
        const box = button.getBoundingClientRect();
        const dial = document.querySelector('.dial')?.getBoundingClientRect() ?? new DOMRect();
        const [x, y] = [dial.x + dial.width / 2, dial.y + dial.height / 2];
        // The dial is round, so this measures from its middle to the nearest corner of the text.
        const gap = Math.hypot(
          Math.max(text.left - x, 0, x - text.right),
          Math.max(text.top - y, 0, y - text.bottom),
        );
        const covers = [...document.querySelectorAll('.buttons button, h1')].some((other) => {
          const { left, right, top, bottom } = other.getBoundingClientRect();
          return left < box.right && right > box.left && top < box.bottom && bottom > box.top;
        });
        return {
          apart: gap > dial.width / 2 && !covers,
          inside: text.left >= 0 && text.right <= innerWidth,
          target: Math.min(box.width, box.height),
        };
      });
      expect(inside).toBe(true);
      expect(apart).toBe(true);
      expect(target).toBeGreaterThanOrEqual(44);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id }) => id)).toEqual([]);
    });
  }
});
