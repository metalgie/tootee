// The list of past sums, in a real browser: seeing them, using them again, and clearing them.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { MOST_SUMS } from '../src/history';
import { answer, button, click, placesOf, placesOfButtons, sum } from './page';

const history = (page: Page) => page.getByRole('region', { name: 'History' });
const entries = (page: Page) => history(page).getByRole('listitem');
const entry = (page: Page, name: string) =>
  history(page).getByRole('button', { name, exact: true });
const clear = (page: Page) => page.getByRole('button', { name: 'Clear history' });
const yes = (page: Page) => page.getByRole('button', { name: 'Yes, clear it' });
const keep = (page: Page) => page.getByRole('button', { name: 'Keep it' });
const isEmpty = (page: Page) =>
  expect(history(page).getByRole('status')).toHaveText('No past sums.');

async function boxOf(place: Locator) {
  const box = await place.boundingBox();
  if (!box) throw new Error('it is not on the page');
  return box;
}

/** Fills up the place that all pages on this address share. */
const fillUp = (page: Page) =>
  page.evaluate(() => {
    for (let size = 2 ** 22; size >= 1; size /= 2) {
      try {
        for (let count = 0; ; count++) {
          localStorage.setItem(`filler ${size} ${count}`, 'x'.repeat(size));
        }
      } catch {
        // Full for this size. The next one is smaller.
      }
    }
  });

/** Puts sums on the device before the page opens, as if they had been finished there. */
const fill = (page: Page, sums: string[]) =>
  page.evaluate((sums) => {
    for (const [index, sum] of sums.entries()) {
      localStorage.setItem(`tootee:sum:${index + 1}:test`, sum);
    }
  }, sums);

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('finished sums are listed, newest first, also after closing and reopening', async ({
  page,
}) => {
  await isEmpty(page);
  await click(page, '0.1+0.2=C1÷3=');
  // A problem and an unfinished sum are not kept, and = on a finished sum does not add it again.
  await click(page, 'C5÷0=C9×9=');
  await click(page, '=C4+');
  const list = ['9×9 = 81', '1÷3 ≈0.333333333333333', '0.1+0.2 = 0.3'];
  await expect(entries(page)).toHaveText(list);

  const reopened = await page.context().newPage();
  await page.close();
  await reopened.goto('./');
  await expect(entries(reopened)).toHaveText(list);
  await expect(sum(reopened)).toHaveText('9×9');
});

test('sums that arrive all at once are each listed', async ({ page }) => {
  await page.keyboard.insertText('1+1=+1=');
  await expect(entries(page)).toHaveText(['2+1 = 3', '1+1 = 2']);
});

test('the last sum of an earlier version is the first entry', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('tootee:last-sum', '1÷3'));
  await page.reload();
  await expect(sum(page)).toHaveText('1÷3');
  await click(page, '×3=');
  await expect(entries(page)).toHaveText(['(1÷3)×3 = 1', '1÷3 ≈0.333333333333333']);
});

test('a past sum can be used again, exactly, and is not listed twice', async ({ page }) => {
  await click(page, '1÷3=C1+1=C5+');
  await entry(page, '1÷3 ≈0.333333333333333').click();
  await expect(sum(page)).toHaveText('1÷3');
  await expect(answer(page)).toHaveText('≈0.333333333333333');
  await page.keyboard.press('Enter');
  await expect(entries(page)).toHaveCount(2);
  // Characters without a key press arrive too, so the field that nobody sees is ready again.
  await page.keyboard.insertText('×');
  await page.keyboard.type('3=');
  await expect(sum(page)).toHaveText('(1÷3)×3');
  await expect(answer(page)).toHaveText('1');
  await expect(entries(page)).toHaveCount(3);
});

test('a finger can pick a past sum, and sees it, also far down on a small screen', async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 360, height: 400 },
  });
  const page = await context.newPage();
  await page.goto('./');
  await click(page, '1+1=C2+2=');
  await entry(page, '1+1 = 2').tap();
  await expect(sum(page)).toHaveText('1+1');
  await expect(sum(page)).toBeInViewport();
  await expect(answer(page)).toBeInViewport();
  await context.close();
});

test('a double tap on a past sum presses no button that comes under the finger', async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 360, height: 560 },
  });
  const page = await context.newPage();
  await page.goto('./');
  await click(page, '1+1=C2+2=');
  await entry(page, '1+1 = 2').scrollIntoViewIfNeeded();
  const { x, y } = await boxOf(entry(page, '1+1 = 2'));
  const tap = () => page.touchscreen.tap(x + 20, y + 20);
  await tap();
  // The page has scrolled, so a button of the calculator is there now. Otherwise this proves nothing.
  const isOnButton = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x, y)?.closest('.buttons button') != null,
    [x + 20, y + 20] as const,
  );
  expect(isOnButton).toBe(true);
  await tap();
  await expect(sum(page)).toHaveText('1+1');
  // A tap on another button counts at once, and after a moment the same place counts again.
  await button(page, '+').tap();
  await expect(sum(page)).toHaveText('2+');
  await page.evaluate(() => new Promise((done) => setTimeout(done, 600)));
  await tap();
  await expect(sum(page)).toHaveText(/^2\+.$/);
  await context.close();
});

test('clearing asks first, then clears the screen and the device for good', async ({ page }) => {
  await click(page, '1+1=C2+2=');
  await clear(page).click();
  await expect(history(page)).toContainText('Clear the whole history for good?');
  await expect(entries(page)).toHaveCount(2);
  await expect(keep(page)).toBeFocused();
  await keep(page).click();
  await expect(entries(page)).toHaveCount(2);
  // From here on Enter means = again.
  await page.keyboard.type('+1');
  await page.keyboard.press('Enter');
  await expect(yes(page)).toHaveCount(0);
  await expect(entries(page)).toHaveCount(3);

  await clear(page).click();
  await yes(page).click();
  await isEmpty(page);
  await expect(entries(page)).toHaveCount(0);
  await expect(clear(page)).toHaveCount(0);
  // The finished sum above was part of the history.
  await expect(sum(page)).toBeEmpty();
  await expect(answer(page)).toBeEmpty();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await page.reload();
  await isEmpty(page);
  await expect(sum(page)).toBeEmpty();
});

test('clearing leaves an unfinished sum alone', async ({ page }) => {
  await click(page, '1+1=C2+3');
  await clear(page).click();
  await yes(page).click();
  await expect(sum(page)).toHaveText('2+3');
  await page.keyboard.press('Enter');
  await expect(entries(page)).toHaveText(['2+3 = 5']);
});

test('a double-click clears nothing', async ({ page }) => {
  // Also if a design puts the two buttons in the same place.
  await page.addStyleTag({
    content: '.clear button { position: fixed; top: 0; left: 0; width: 9rem; height: 3rem; }',
  });
  await click(page, '1+1=');
  await clear(page).dblclick();
  await expect(yes(page)).toBeVisible();
  await expect(entries(page)).toHaveCount(1);
  // The next click counts again.
  await yes(page).click();
  await isEmpty(page);
});

test('after a double-click or half a click on the wrong button, Enter clears nothing', async ({
  page,
}) => {
  await click(page, '1+1=');
  // Near the end of "Clear history", where "Yes, clear it" could come to be.
  const at = await boxOf(clear(page));
  await page.mouse.dblclick(at.x + at.width - 8, at.y + at.height - 6);
  await expect(keep(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(entries(page)).toHaveCount(1);

  // Someone presses "Yes", changes their mind, and lets go outside the window.
  await clear(page).click();
  await yes(page).dispatchEvent('mousedown');
  await yes(page).hover();
  await page.mouse.down();
  await expect(keep(page)).toBeFocused();
});

test('a double-click on a past sum presses no button that comes under the mouse', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 400 });
  await click(page, '1+1=C2+2=');
  await entry(page, '1+1 = 2').scrollIntoViewIfNeeded();
  // Near the left side, where the 7 comes to be, and not a gap between buttons.
  await entry(page, '1+1 = 2').dblclick({ position: { x: 20, y: 25 } });
  await expect(answer(page)).toHaveText('2');
  await expect(answer(page)).toBeInViewport();
  await expect(sum(page)).toHaveText('1+1');
});

test('all of it works with the keyboard alone', async ({ page }) => {
  await page.keyboard.type('1+1=C2+2=');
  await button(page, '=').focus();
  await page.keyboard.press('Tab');
  await expect(clear(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(entry(page, '1+1 = 2')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(sum(page)).toHaveText('1+1');

  // The question gets the keyboard, on the button that does no harm.
  await clear(page).focus();
  await page.keyboard.press('Enter');
  await expect(keep(page)).toBeFocused();
  await expect(keep(page)).toHaveAccessibleDescription('Clear the whole history for good?');
  await page.keyboard.press('Enter');
  await expect(clear(page)).toBeFocused();
  // Escape answers no, and does not touch the sum as it would otherwise.
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  await expect(clear(page)).toBeFocused();
  await expect(sum(page)).toHaveText('1+1');

  await page.keyboard.press('Enter');
  // Here Escape only cancels a character that is being put together, as in Japanese.
  await page.locator('input').dispatchEvent('keydown', { key: 'Escape', isComposing: true });
  await expect(keep(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(yes(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await isEmpty(page);
  await page.keyboard.insertText('6÷2=');
  await expect(entries(page)).toHaveText(['6÷2 = 3']);
});

test('two windows share one history, and clearing it in one clears it in the other', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await other.goto('./');
  await click(page, '1+1=');
  await expect(entries(other)).toHaveText(['1+1 = 2']);
  await click(other, '2+2=');
  await click(page, 'C3+3=');
  const all = ['3+3 = 6', '2+2 = 4', '1+1 = 2'];
  await expect(entries(page)).toHaveText(all);
  await expect(entries(other)).toHaveText(all);

  await click(page, 'C7');
  await clear(page).click();
  await clear(other).click();
  await yes(other).click();
  await isEmpty(page);
  await expect(sum(page)).toHaveText('7');
  await click(page, '=');
  await expect(entries(page)).toHaveText(['7 = 7']);
  await expect(entries(other)).toHaveText(['7 = 7']);
  // The question was about sums that are gone, so it must not be there for the new one.
  await expect(yes(page)).toHaveCount(0);

  // The finished sum in the other window was part of the history.
  await clear(other).click();
  await yes(other).click();
  await isEmpty(page);
  await expect(sum(page)).toBeEmpty();
  await page.reload();
  await isEmpty(page);
});

for (const { width, letters } of [
  { width: 320, letters: 16 },
  { width: 320, letters: 32 },
  { width: 1280, letters: 16 },
]) {
  test(`the history never moves the buttons, screen ${width} wide, letters of ${letters}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 720 });
    const bigger = { content: `html { font-size: ${letters}px; }` };
    await page.addStyleTag(bigger);
    const atFirst = await placesOfButtons(page);
    expect(atFirst).toHaveLength(18);
    await click(page, '1+1=');
    expect(await placesOfButtons(page)).toEqual(atFirst);
    const [before] = await placesOf(clear(page));
    await clear(page).click();
    expect(await placesOfButtons(page)).toEqual(atFirst);
    // "Yes" must not come where "Clear history" was. Some phones do not say that a tap is the second.
    const [after] = await placesOf(yes(page));
    if (!before || !after) throw new Error('a button is missing');
    const isBeside = after.x >= before.x + before.width || after.y >= before.y + before.height;
    expect(isBeside).toBe(true);

    // Many sums, and the longest there are.
    await fill(page, [...Array(50).fill('9'.repeat(998) + '÷7'), '0.' + '7'.repeat(30)]);
    await page.reload();
    await page.addStyleTag(bigger);
    await expect(entries(page)).toHaveCount(52);
    expect(await placesOfButtons(page)).toEqual(atFirst);
    // Nothing sticks out sideways, and no part of an answer is hidden.
    const isCut = await history(page).evaluate((element) =>
      [element, ...element.querySelectorAll('ol, li, button, .answer')].some(
        (each) => each.scrollWidth > each.clientWidth + 1 && each.clientWidth > 0,
      ),
    );
    expect(isCut).toBe(false);
  });
}

test('answering the question moves nothing, also at the very end of the page', async ({ page }) => {
  // Were the page shorter without the question, everything on it would jump at this moment.
  await page.setViewportSize({ width: 390, height: 844 });
  await click(page, '1+1=');
  const top = () => page.locator('.buttons').evaluate((all) => all.getBoundingClientRect().top);
  await clear(page).click();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const asked = await top();
  await keep(page).click();
  expect(await top()).toBe(asked);
});

test('the field for typing is always in sight, so that Safari does not scroll to it', async ({
  page,
}) => {
  // Safari scrolls to it after each click, also when told not to, and the whole page would jump.
  await page.setViewportSize({ width: 390, height: 500 });
  await click(page, '1+1=');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const isInSight = await page.locator('.field').evaluate((field) => {
    const { top, bottom } = field.getBoundingClientRect();
    return window.scrollY > 0 && top >= 0 && bottom <= innerHeight;
  });
  expect(isInSight).toBe(true);
});

test('one damaged entry does not cost the others', async ({ page }) => {
  await fill(page, ['1+1', '{"broken": 0.1+', '3+3']);
  await page.reload();
  await expect(entries(page)).toHaveText(['3+3 = 6', '1+1 = 2']);
});

test('if the browser cannot keep the sums, tootee says so', async ({ page }) => {
  await expect(history(page)).not.toContainText('not saving');
  await fillUp(page);
  await click(page, '1+1=C2+2=');
  const list = ['2+2 = 4', '1+1 = 2'];
  await expect(entries(page)).toHaveText(list);
  await expect(history(page)).toContainText('is not saving every sum');

  // Another page on this address changes something. The sums stay, as the message promises.
  const other = await page.context().newPage();
  await other.goto('./');
  await other.evaluate(() => localStorage.removeItem('filler 4194304 0'));
  await page.evaluate(() => new Promise((done) => setTimeout(done, 200)));
  await expect(entries(page)).toHaveText(list);
  await expect(sum(page)).toHaveText('2+2');
  await expect(history(page)).toContainText('is not saving every sum');
});

test('with blocked storage the sums are listed until tootee closes, and it says so', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await page.reload();
  await expect(history(page)).toContainText('is not saving every sum');
  await click(page, '1+1=C2+2=');
  await expect(entries(page)).toHaveText(['2+2 = 4', '1+1 = 2']);
  await clear(page).click();
  await yes(page).click();
  await expect(entries(page)).toHaveCount(0);
  await expect(sum(page)).toBeEmpty();
});

test('another window that looks late still notices that the history was cleared', async ({
  page,
  context,
}) => {
  // Browsers slow down windows that are out of sight. By the time this one looks, there is a new sum.
  await click(page, '1+1=');
  await clear(page).click();
  const other = await context.newPage();
  await other.goto('./');
  await other.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('tootee:sum:1:other', '7+1');
  });
  await expect(entries(page)).toHaveText(['7+1 = 8']);
  await expect(sum(page)).toBeEmpty();
  await expect(yes(page)).toHaveCount(0);
});

test('a page that saves something all the time does not hold up the list', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await other.goto('./');
  await other.evaluate(() => {
    localStorage.setItem('tootee:sum:1:other', '5+5');
    setInterval(() => localStorage.setItem('another-page', String(Math.random())), 10);
  });
  await expect(entries(page)).toHaveText(['5+5 = 10'], { timeout: 2000 });
});

test('going back to a page that the browser had put aside shows the history as it is now', async ({
  page,
}) => {
  await click(page, '1+1=');
  // The browser under test never puts a page aside, so this tells the page that it did.
  await page.evaluate(() => {
    localStorage.clear();
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await isEmpty(page);
  await expect(sum(page)).toBeEmpty();
});

test('a full history of the longest sums opens quickly, and typing stays instant', async ({
  page,
}) => {
  // 200 divisions and additions each, about the most work that fits in a sum.
  await fill(page, Array(MOST_SUMS).fill('1÷97' + '+1÷97'.repeat(199)));
  await page.reload();
  await expect(entries(page)).toHaveCount(MOST_SUMS);
  const opened = await page.evaluate(async () => {
    // The browser writes this time down a little after the picture itself, so this waits for it.
    const [first] = await new Promise<PerformanceEntry[]>((done) => {
      new PerformanceObserver((list, observer) => {
        const found = list.getEntriesByName('first-contentful-paint');
        if (found.length > 0) {
          observer.disconnect();
          done(found);
        }
      }).observe({ type: 'paint', buffered: true });
    });
    return first?.startTime ?? Infinity;
  });
  const pressed = await page.evaluate(async () => {
    const key = (name: string) =>
      [...document.querySelectorAll<HTMLButtonElement>('.buttons button')].find(
        (button) => button.textContent.trim() === name,
      );
    const start = performance.now();
    for (const name of ['C', '1', '+', '1', '=']) {
      key(name)?.click();
      // Makes the browser work out the new layout now, as it would before showing it.
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    }
    return (performance.now() - start) / 5;
  });
  console.log(`opened after ${Math.round(opened)} ms, a key takes ${Math.round(pressed)} ms`);
  // Far above what it takes, so that a slow test machine does not fail it by chance.
  expect(opened).toBeLessThan(3000);
  expect(pressed).toBeLessThan(200);
});
