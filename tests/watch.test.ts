// The watch, in a real browser: that it moves, rests, fits and can be read, and never slows a key down.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { answer, button, click, sum } from './page';

const LONG_ANSWER = '−0.' + '7'.repeat(30);
const TYPED = {
  nothing: 'C',
  'a sum': 'C128*7.5+42',
  'an answer': 'C128*7.5+42=',
  'a long answer': 'C-0.' + '7'.repeat(30) + '=',
  'an answer with a power': 'C-.' + '0'.repeat(40) + '7/3=',
  'a long sum': 'C' + '1234567+'.repeat(40),
  'a long sum with an answer': 'C1234.5678*98765.4321/3.14159+17.25*1048576-99=',
  'a carried-on sum': 'C1/3=*3/7=+1=/9',
  'a problem': 'C1,5=',
};

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

/** Puts in one of these. ≈ is on no keyboard, and arrives in the field that nobody sees. */
async function enter(page: Page, [, ...keys]: string) {
  await page.keyboard.press('Escape');
  await page.keyboard.type(keys.join(''));
}

const running = (page: Page) => page.evaluate(() => document.getAnimations().length);

const handAt = (page: Page) =>
  page.locator('.turning').evaluate((hand) => parseFloat(getComputedStyle(hand).rotate) || 0);

test('each key moves the hand one mark, and an answer sends it once around', async ({ page }) => {
  await click(page, '1+1');
  await expect.poll(() => handAt(page)).toBe(18);
  await page.keyboard.press('Enter');
  await expect.poll(() => handAt(page)).toBe(18 + 360);
});

test('a typed * presses the button with ×', async ({ page }) => {
  await page.keyboard.type('2*');
  const isMoving = await button(page, '×')
    .locator('.face')
    .evaluate((face) => face.getAnimations().length > 0);
  expect(isMoving).toBe(true);
});

test('everything rests when nothing happens, so it does not drain a battery', async ({ page }) => {
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      document.documentElement.dataset.frames = 'asked';
      return real(callback);
    };
  });
  await page.reload();
  await page.mouse.move(100, 100);
  await click(page, '1÷3=');
  expect(await running(page)).toBeGreaterThan(0);
  await expect.poll(() => running(page)).toBe(0);
  // Nor does the page draw anything itself, picture after picture.
  await expect(page.locator('html')).not.toHaveAttribute('data-frames');
});

test.describe('on a device that asks for less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('nothing moves by itself, and the hand is simply at its new place', async ({ page }) => {
    await page.mouse.move(100, 100);
    await page.keyboard.type('1/3=');
    expect(await running(page)).toBe(0);
    expect(await handAt(page)).toBe(18 + 360);
    await expect(page.locator('.trace')).toBeHidden();
  });
});

for (const slower of [1, 4]) {
  test(`the next picture shows the key, processor ${slower} times slower`, async ({ page }) => {
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('Emulation.setCPUThrottlingRate', { rate: slower });
    await page.evaluate(() => {
      const late: string[] = [];
      const times: number[] = [];
      let typed = '';
      // Before the page hears of the key, so that this counts all of its work.
      window.addEventListener(
        'keypress',
        ({ key, timeStamp }) => {
          typed = key === '=' ? typed : typed + key;
          requestAnimationFrame(() => {
            const shown = document.querySelector('[data-testid="sum"]')?.textContent;
            const answer = document.querySelector('[data-testid="answer"]')?.textContent;
            if (shown !== typed || (key === '=') !== (answer !== '')) late.push(`${typed}${key}`);
            // After this, the browser has worked out the picture and hands it to the screen.
            const { port1, port2 } = new MessageChannel();
            port1.onmessage = () => times.push(performance.now() - timeStamp);
            port2.postMessage('');
          });
        },
        { capture: true },
      );
      // C is not a character, so it starts this over too.
      window.addEventListener('keydown', ({ key }) => {
        if (key === 'Escape') typed = '';
      });
      Object.assign(window, { late, times });
    });
    // Three answers after each other, so that keys come while the hand is still going around.
    for (let round = 0; round < 3; round++) {
      await page.keyboard.press('Escape');
      await page.keyboard.type('12+34+5678.9+1=', { delay: 30 });
    }
    // The last pictures may still be on their way when the typing is done.
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { times: number[] }).times.length))
      .toBe(45);
    const { late, times } = await page.evaluate(() => {
      const { late, times } = window as unknown as { late: string[]; times: number[] };
      return { late, times: times.sort((a, b) => a - b) };
    });
    expect(late).toEqual([]);
    expect(times).toHaveLength(45);
    const [middle = NaN, slowest = NaN] = [times[22], times[44]];
    console.log(
      `${slower} times slower: a key takes ${middle.toFixed(1)} ms, at most ${slowest.toFixed(1)}`,
    );
    // Far above what it takes, so that a slow test machine does not fail it by chance.
    expect(middle).toBeLessThan(100);
  });
}

// 640 by 400 is a window of 1280 by 800 with the page zoomed to 200%.
const SCREENS: { width: number; height: number; letters?: number }[] = [
  { width: 1280, height: 800 },
  { width: 1280, height: 800, letters: 32 },
  { width: 390, height: 844, letters: 32 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 640, height: 400 },
  { width: 768, height: 1024 },
  { width: 820, height: 700 },
  { width: 1000, height: 600 },
  { width: 1280, height: 560 },
  { width: 1920, height: 1080 },
  { width: 3440, height: 1440 },
];
for (const { width, height, letters = 16 } of SCREENS) {
  const screen = `screen of ${width} by ${height}, letters of ${letters}`;
  test(`every text is whole and in its place, ${screen}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    // As someone sees it who has asked the browser for larger letters.
    await page.addStyleTag({ content: `html { font-size: ${letters}px }` });
    const places = () =>
      page.evaluate(() => {
        const boxOf = (name: string) =>
          document.querySelector(name)?.getBoundingClientRect() ?? new DOMRect();
        const dial = boxOf('.dial');
        /** How far the lines of a text reach: 1 is the edge of the dial. */
        const reach = (name: string) => {
          const range = document.createRange();
          range.selectNodeContents(document.querySelector(name) ?? document.body);
          const clip = boxOf('.sum');
          return Math.max(
            0,
            ...[...range.getClientRects()].flatMap(({ left, right, top, height }) => {
              const middle = top + height / 2;
              // A very long sum scrolls. What is scrolled out of sight does not count.
              if (name === '.shown' && (middle < clip.top || middle > clip.bottom)) return [];
              const [x, y] = [dial.x + dial.width / 2, dial.y + dial.height / 2];
              return [left, right].map(
                (side) => Math.hypot(side - x, middle - y) / (dial.width / 2.15),
              );
            }),
          );
        };
        const [result] = [...document.querySelectorAll('.result')].filter((each) =>
          each.querySelector('output:not(:empty)') ? true : each.classList.contains('problem'),
        );
        const problem = document.querySelector('.problem');
        const lowest = boxOf('.sum').bottom;
        const highest = problem?.textContent?.trim()
          ? boxOf('.problem').top + parseFloat(getComputedStyle(problem).paddingTop)
          : boxOf('output').top;
        return {
          reach: [reach('.shown'), reach('output'), reach('.problem')],
          runsInto: result && document.querySelector('.has-result') ? lowest - highest : 0,
          buttons: boxOf('.buttons').toJSON() as DOMRect,
          dial: dial.toJSON() as DOMRect,
          isSignWhole: boxOf('.face svg').width < boxOf('.face:has(svg)').width,
          isTooWide: document.documentElement.scrollWidth > innerWidth,
          isTooTall: document.documentElement.scrollHeight > innerHeight,
        };
      });
    const { buttons } = await places();
    const every = { ...TYPED, 'the longest message': 'C≈2=' };
    for (const [what, keys] of Object.entries(every)) {
      await enter(page, keys);
      const now = await places();
      // The engraved ring begins at 0.7.
      expect(Math.max(...now.reach), what).toBeLessThan(0.7);
      expect(now.runsInto, what).toBeLessThan(1);
      expect(now.isSignWhole, what).toBe(true);
      expect(now.isTooWide, what).toBe(false);
      // On a computer everything is in sight at once.
      if (width >= 960 && height >= 704 && letters === 16) expect(now.isTooTall, what).toBe(false);
      expect(now.buttons, what).toEqual(buttons);
      const isApart = now.dial.right <= buttons.left || now.dial.bottom <= buttons.top;
      expect(isApart, what).toBe(true);
    }
  });
}

test('the end of a long sum shows, also when its answer makes the place smaller', async ({
  page,
}) => {
  await page.keyboard.insertText('1234567+'.repeat(100) + '1');
  const isAtEnd = () =>
    page
      .locator('.sum')
      .evaluate((box) => Math.abs(box.scrollTop + box.clientHeight - box.scrollHeight) < 2);
  expect(await isAtEnd()).toBe(true);
  await page.keyboard.press('Enter');
  await expect(answer(page)).toHaveText('123456701');
  expect(await isAtEnd()).toBe(true);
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

test('where the keyboard is can be seen', async ({ page }) => {
  // Typing goes into the sum: a line stands at its end.
  await expect(page.locator('.field')).toBeFocused();
  const line = () =>
    page.locator('.shown').evaluate((shown) => getComputedStyle(shown, '::after').borderLeftWidth);
  expect(await line()).toBe('2px');
  for (const keys of ['', '1+1=', '2+' + '3'.repeat(200)]) {
    await page.keyboard.type(keys);
    await page.keyboard.press('Tab');
    const outline = await page
      .locator(':focus')
      .evaluate((element) => getComputedStyle(element).outline);
    expect(outline).toContain('2px');
  }
  expect(await line()).not.toBe('2px');
});

// The automatic accessibility check. It cannot judge letters on a picture, so contrast has a test of
// its own below.
for (const { name, use } of [
  { name: 'on a wide screen', use: {} },
  { name: 'on a phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
]) {
  test.describe(name, () => {
    test.use(use);
    test('the page passes the accessibility check', async ({ page }) => {
      const expectNoProblems = async (what: string) => {
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join()}`),
          what,
        ).toEqual([]);
      };
      for (const [what, keys] of Object.entries(TYPED)) {
        await enter(page, keys);
        await expectNoProblems(what);
      }
      await page.getByRole('button', { name: 'Clear history' }).click();
      await expectNoProblems('the question');
    });

    test('every text stands out from what is behind it', async ({ page }) => {
      for (const keys of [TYPED['a long answer'], TYPED['a problem'], TYPED['a long sum']]) {
        await enter(page, keys);
        await expect.poll(() => running(page)).toBe(0);
        const least = await contrasts(page);
        expect(Object.keys(least).length).toBeGreaterThan(8);
        for (const [what, contrast] of Object.entries(least)) {
          expect(contrast, what).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  });
}

/**
 * The least contrast of each text with what is really behind it. This hides the letters, takes a
 * picture, and compares the colour of the letters with every pixel where they were.
 */
async function contrasts(page: Page): Promise<Record<string, number>> {
  const hide = await page.addStyleTag({
    content: `.shown, .problem, h1, h2, .face, .history :is(p, button, span) {
        color: transparent !important; forced-color-adjust: none !important; }
      output { background: none !important; }
      .face svg, .shown::after { visibility: hidden !important; }`,
  });
  const picture = (await page.screenshot({ animations: 'disabled' })).toString('base64');
  await hide.evaluate((style) => (style as HTMLElement).remove());
  return page.evaluate(async (picture) => {
    const image = new Image();
    image.src = `data:image/png;base64,${picture}`;
    await image.decode();
    const pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
    if (!pen) throw new Error('no canvas');
    pen.drawImage(image, 0, 0);
    const brightness = (colour: ArrayLike<number>) =>
      [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
        const part = (colour[index] ?? 0) / 255;
        return sum + weight * (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);
      }, 0);
    const between = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const least: Record<string, number> = {};
    for (const element of document.querySelectorAll(
      '.shown, output, .problem, h1, h2, .face, .history p, .history button, .past-sum, .answer',
    )) {
      if (!element.textContent?.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(element);
      const { color, backgroundImage, backgroundClip } = getComputedStyle(element);
      // Gold letters have several colours. Each of them counts, but not what is see-through.
      const written = backgroundClip === 'text' ? backgroundImage : color;
      const colours = [...written.matchAll(/rgba?\(([^)]+)\)/g)]
        .map(([, parts = '']) => parts.split(/[ ,/]+/).map(Number))
        .filter(([, , , alpha = 1]) => alpha === 1);
      if (colours.length === 0) throw new Error(`no colour in ${written}`);
      const name = `${element.className || element.tagName} ${element.textContent.trim().slice(0, 20)}`;
      const clip = element.closest('.sum, .past')?.getBoundingClientRect();
      for (const box of range.getClientRects()) {
        const top = Math.max(box.top, clip?.top ?? 0, 0);
        const bottom = Math.min(box.bottom, clip?.bottom ?? innerHeight, innerHeight);
        if (bottom - top < 1 || box.width < 1) continue;
        const { data } = pen.getImageData(box.left, top, box.width, bottom - top);
        for (let at = 0; at < data.length; at += 4) {
          const behind = brightness(data.subarray(at, at + 3));
          for (const colour of colours) {
            const contrast = between(behind, brightness(colour));
            if (contrast < (least[name] ?? Infinity)) least[name] = contrast;
          }
        }
      }
    }
    return least;
  }, picture);
}

test.describe('with high contrast', () => {
  test.use({ contextOptions: { forcedColors: 'active' } });

  test('every text can be seen', async ({ page }) => {
    // What the system picks cannot be asked for, so this looks at the picture: where something is
    // written, there must be very light and very dark pixels.
    const range = (place: Locator) =>
      place.screenshot({ animations: 'disabled' }).then((picture) =>
        page.evaluate(async (picture) => {
          const image = new Image();
          image.src = `data:image/png;base64,${picture}`;
          await image.decode();
          const pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
          if (!pen) throw new Error('no canvas');
          pen.drawImage(image, 0, 0);
          const { data } = pen.getImageData(0, 0, image.width, image.height);
          const greens = data.filter((_, index) => index % 4 === 1);
          return greens.reduce((a, b) => Math.max(a, b)) - greens.reduce((a, b) => Math.min(a, b));
        }, picture.toString('base64')),
      );
    const seen = async (places: string[]) => {
      for (const place of places) {
        expect(await range(page.locator(place).first()), place).toBeGreaterThan(130);
      }
    };
    await enter(page, TYPED['a long answer']);
    await seen(['.shown', 'output', 'h1', 'h2', '.equals', '.wide', '.past-sum', '.answer']);
    await enter(page, TYPED['a problem']);
    await seen(['.shown', '.problem']);
    // Contrast is up to the system here, and the check does not know its colours.
    const { violations } = await new AxeBuilder({ page }).disableRules('color-contrast').analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
  });
});

test('copying from the dial gives plain text', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.keyboard.type('-0.' + '7'.repeat(30) + '=');
  for (const [place, text] of [
    [answer(page), LONG_ANSWER],
    [sum(page), LONG_ANSWER],
  ] as const) {
    await place.click({ clickCount: 3 });
    await page.keyboard.press('ControlOrMeta+c');
    const types = await page.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      return item?.types;
    });
    expect(types).toEqual(['text/plain']);
    expect((await page.evaluate(() => navigator.clipboard.readText())).trim()).toBe(text);
  }
});

test('copying the sum together with its answer keeps the two numbers apart', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const copied = async () => {
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('ControlOrMeta+c');
    return page.evaluate(() => navigator.clipboard.readText());
  };
  await page.keyboard.type('3*5');
  expect(await copied()).not.toContain('=');
  await page.keyboard.press('Enter');
  expect(await copied()).toContain('3×5 = 15');
  await page.keyboard.type('C1/3=');
  expect(await copied()).toContain('1÷3 ≈0.333333333333333');
});

test('a long sum stays on the dial in a browser that cannot count whole lines', async ({
  page,
}) => {
  // Such a browser does not know round().
  await page.route('**/*.css', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replaceAll('round(', 'unknown('),
    });
  });
  await page.reload();
  for (const keys of ['1234567+'.repeat(100), '1=']) {
    await page.keyboard.type(keys);
    const isInside = await page.evaluate(() => {
      const [text, dial] = ['.sum', '.dial'].map((name) =>
        document.querySelector(name)?.getBoundingClientRect(),
      );
      return text && dial && text.top > dial.top && text.bottom < dial.bottom;
    });
    expect(isInside).toBe(true);
  }
});
