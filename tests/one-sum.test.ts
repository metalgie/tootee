// The whole way through, in a real browser: key press, answer, saving, and no internet.
import { expect, test, type Page } from '@playwright/test';
import { APP_NAME } from '../src/app-info';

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

test('every sign has a button, and × goes before +', async ({ page }) => {
  await click(page, '2+3×4=');
  await expect(answer(page)).toHaveText('14');
  await click(page, 'C1−6÷4=');
  await expect(answer(page)).toHaveText('−0.5');
});

test('the signs on the keyboard work, and an answer that never ends says so', async ({ page }) => {
  await page.keyboard.type('5*-2/3-1');
  await page.keyboard.press('Enter');
  await expect(sum(page)).toHaveText('5*-2/3-1');
  await expect(answer(page)).toHaveText('≈−4.33333333333333');
});

test('typing / is for dividing, so the browser may not use it too', async ({ page }) => {
  // Firefox opens a search bar on /, and the rest of the sum would end up in there. The test browser
  // has no such bar, so this checks that the page tells the browser that the key is taken.
  await page.evaluate(() => {
    window.addEventListener('keypress', (event) => {
      document.body.dataset.taken = `${event.key} ${event.defaultPrevented}`;
    });
  });
  await page.keyboard.type('6/');
  await expect(page.locator('body')).toHaveAttribute('data-taken', '/ true');
});

test('dividing by zero gets a message, not an answer', async ({ page }) => {
  await click(page, '5÷0=');
  await expect(page.getByRole('alert')).toContainText('by zero');
  await expect(answer(page)).toBeEmpty();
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

test('Space on a button reached with Tab presses that button, and adds no space', async ({
  page,
}) => {
  await page.getByRole('button', { name: '7', exact: true }).focus();
  await page.keyboard.press('Space');
  await page.keyboard.type('+1');
  await expect(sum(page)).toHaveText('7+1');
});

test('a character typed by its number, as Windows allows, is not lost', async ({
  page,
  context,
}) => {
  // Alt and 0247 on the number pad types ÷. It arrives as a character without a key of its own, so
  // it is sent that way here. Lost, 6÷2+1 would be answered as 62+1.
  const devtools = await context.newCDPSession(page);
  await page.keyboard.type('6');
  await devtools.send('Input.dispatchKeyEvent', { type: 'char', text: '÷', key: '÷' });
  await page.keyboard.type('2+1');
  await page.keyboard.press('Enter');
  await expect(sum(page)).toHaveText('6÷2+1');
  await expect(answer(page)).toHaveText('4');
});

test('an unfinished sum gets a message, not an answer', async ({ page }) => {
  await click(page, '1+=');
  await expect(page.getByRole('alert')).toContainText('not finished');
  await expect(answer(page)).toBeEmpty();
});

test('typing something it cannot read gets a message, never the answer to another sum', async ({
  page,
}) => {
  await page.keyboard.type('1,5+2,5');
  await page.keyboard.press('Enter');
  await expect(sum(page)).toHaveText('1,5+2,5');
  await expect(page.getByRole('alert')).toContainText('cannot read');
  await expect(answer(page)).toBeEmpty();
});

test('Backspace fixes a typing mistake', async ({ page }) => {
  await page.keyboard.type('0.1+0.3');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('2');
  await page.keyboard.press('Enter');
  await expect(answer(page)).toHaveText('0.3');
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

test('it has everything browsers ask for before they offer to install it', async ({ page }) => {
  // The test browser is a cut-down one, whose own check approves anything. So the rules are written
  // out here. They come from https://web.dev/articles/install-criteria.
  const { manifest, measured } = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) throw new Error('the page does not mention its manifest');
    const manifest = await (await fetch(link.href)).json();
    // Load and measure every icon, so that a missing file or a wrong size is noticed.
    const measured = await Promise.all(
      manifest.icons.map(async ({ src }: { src: string }) => {
        const image = new Image();
        image.src = new URL(src, link.href).href;
        await image.decode();
        return `${image.naturalWidth}x${image.naturalHeight}`;
      }),
    );
    return { manifest, measured };
  });
  expect(manifest).toMatchObject({
    name: APP_NAME,
    short_name: APP_NAME,
    start_url: '/tootee/',
    scope: '/tootee/',
    display: 'standalone',
  });
  expect(measured).toEqual(['192x192', '512x512']);
  expect(manifest.icons.map(({ sizes }: { sizes: string }) => sizes)).toEqual(measured);
});
