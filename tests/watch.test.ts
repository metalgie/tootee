// The watch, in a real browser: that it looks the same everywhere.
import { expect, test } from '@playwright/test';
import { button, click } from './page';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test.describe('without anything from another site', () => {
  test('the font comes with the page, with its licence, also with the network off', async ({
    page,
    context,
    baseURL,
  }) => {
    const from = new Set<string>();
    context.on('request', (request) => from.add(new URL(request.url()).origin));
    await page.reload();
    await page.evaluate(async () => void (await navigator.serviceWorker.ready));
    expect((await page.request.get('./fonts/jost-LICENSE.txt')).ok()).toBe(true);
    await context.setOffline(true);
    const reopened = await context.newPage();
    await reopened.goto('./');
    await click(reopened, '1+1=');
    const isThere = await reopened.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].map(({ family, status }) => `${family} ${status}`);
    });
    expect(isThere).toEqual(['Jost loaded']);
    expect([...from]).toEqual([new URL(baseURL ?? '').origin]);
  });
});

test('every sign is whole on its button, also on a phone with large letters', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addStyleTag({ content: 'html { font-size: 32px }' });
  const place = button(page, 'Delete last character');
  const [outer, inner] = [await place.boundingBox(), await place.locator('svg').boundingBox()];
  expect(inner?.width).toBeLessThan(outer?.width ?? 0);
});
