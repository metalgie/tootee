// The whole way through, in a real browser: key press, answer, saving, and no internet.
import { expect, test, type Page } from '@playwright/test';

const answer = (page: Page) => page.getByTestId('answer');
const sum = (page: Page) => page.getByTestId('sum');

async function click(page: Page, keys: string) {
  for (const key of keys) await page.getByRole('button', { name: key, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('clicking 0.1 + 0.2 = shows exactly 0.3', async ({ page }) => {
  await click(page, '0.1+0.2=');
  await expect(answer(page)).toHaveText('0.3');
});

test('typing 0.1 + 0.2 and Enter shows exactly 0.3', async ({ page }) => {
  await page.keyboard.type('0.1+0.2');
  await expect(sum(page)).toHaveText('0.1+0.2');
  await page.keyboard.press('Enter');
  await expect(answer(page)).toHaveText('0.3');
});

test('Enter after clicking works out the sum, and does not press the clicked button again', async ({
  page,
}) => {
  await click(page, '0.1+0.2');
  await page.keyboard.press('Enter');
  await expect(sum(page)).toHaveText('0.1+0.2');
  await expect(answer(page)).toHaveText('0.3');
});

test('Enter on a button reached with Tab presses that button, once', async ({ page }) => {
  await page.getByRole('button', { name: '7', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(sum(page)).toHaveText('7');
  await expect(answer(page)).toBeEmpty();
});

test('an unfinished sum gets a message, not an answer', async ({ page }) => {
  await click(page, '1+=');
  await expect(page.getByRole('alert')).toContainText('two numbers');
  await expect(answer(page)).toBeEmpty();
});

test('the sum is still there after a reload, and after closing and reopening', async ({ page }) => {
  await click(page, '0.1+0.2=');
  await page.reload();
  await expect(sum(page)).toHaveText('0.1+0.2');
  await expect(answer(page)).toHaveText('0.3');

  const reopened = await page.context().newPage();
  await page.close();
  await reopened.goto('./');
  await expect(answer(reopened)).toHaveText('0.3');
});

test('damaged saved data does not stop the page from opening and working', async ({ page }) => {
  await click(page, '1+1=');
  // Damage everything the page saved, whatever its name is.
  const damaged = await page.evaluate(() => {
    const names = Object.keys(localStorage);
    for (const name of names) localStorage.setItem(name, '{"broken": 0.1+');
    return names.length;
  });
  expect(damaged).toBeGreaterThan(0);
  await page.reload();
  await expect(answer(page)).toBeEmpty();
  await click(page, '0.1+0.2=');
  await expect(answer(page)).toHaveText('0.3');
});

test('blocked storage does not stop the page from opening and working', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await page.reload();
  await click(page, '0.1+0.2=');
  await expect(answer(page)).toHaveText('0.3');
});

test('after one visit it opens and works with the network off', async ({ page, context }) => {
  // The first visit stores a copy of the page. Wait until the browser says that is done.
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await context.setOffline(true);
  // Prove the network really is off, or this test would prove nothing.
  const reachable = await page.evaluate(() =>
    fetch('./not-stored.txt').then(
      () => true,
      () => false,
    ),
  );
  expect(reachable).toBe(false);

  const reopened = await context.newPage();
  await page.close();
  await reopened.goto('./');
  await click(reopened, '0.1+0.2=');
  await expect(answer(reopened)).toHaveText('0.3');
  await reopened.reload();
  await expect(answer(reopened)).toHaveText('0.3');
});

test('the browser agrees that it can be installed', async ({ page, context }) => {
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  const devtools = await context.newCDPSession(page);
  const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors');
  // Test windows are always private ones, and those can never install anything.
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);
  const { errors, url } = await devtools.send('Page.getAppManifest');
  expect(url).toContain('/tootee/');
  expect(errors).toEqual([]);
});
