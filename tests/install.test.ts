// Installing tootee, and what it keeps on the device to open without internet.
import { expect, test } from '@playwright/test';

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
