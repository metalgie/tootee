// The whole way through, in a real browser: key press, answer, saving, and no internet.
import { expect, test, type Page } from '@playwright/test';
import { APP_NAME } from '../src/app-info';

const answer = (page: Page) => page.getByTestId('answer');
const sum = (page: Page) => page.getByTestId('sum');

/** What a screen reader says for each button that is not a digit. ⌫ takes away the last character. */
const NAMES: Record<string, string> = {
  C: 'Clear',
  '⌫': 'Delete last character',
  '÷': 'Divide',
  '×': 'Multiply',
  '−': 'Minus',
  '+': 'Plus',
  '.': 'Point',
  '=': 'Equals',
};

const button = (page: Page, key: string) =>
  page.getByRole('button', { name: NAMES[key] ?? key, exact: true });

async function click(page: Page, keys: string) {
  for (const key of keys) await button(page, key).click();
}

/** Types a character that has no key of its own, as Alt and a number does on Windows. */
async function typeWithoutKey(page: Page, text: string) {
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Input.dispatchKeyEvent', { type: 'char', text, key: text });
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('clicking 0.1 + 0.2 = shows exactly 0.3', async ({ page }) => {
  await click(page, '0.1+0.2=');
  await expect(answer(page)).toHaveText('0.3');
});

test('⌫ fixes a typing mistake, and C starts over', async ({ page }) => {
  await click(page, '0.1+0.3⌫2=');
  await expect(sum(page)).toHaveText('0.1+0.2');
  await expect(answer(page)).toHaveText('0.3');
  await click(page, 'C');
  await expect(sum(page)).toBeEmpty();
  await expect(answer(page)).toBeEmpty();
});

test('1 ÷ 3 = and then × 3 = is exactly 1, also after reopening in between', async ({ page }) => {
  await click(page, '1÷3=');
  await expect(answer(page)).toHaveText('≈0.333333333333333');
  await page.reload();
  await click(page, '×3');
  await expect(sum(page)).toHaveText('(1÷3)×3');
  await click(page, '=');
  await expect(answer(page)).toHaveText('1');
  await page.reload();
  await expect(sum(page)).toHaveText('(1÷3)×3');
  await expect(answer(page)).toHaveText('1');
});

test('1 + 2 = and then × 3 = is 9', async ({ page }) => {
  await click(page, '1+2=×3=');
  await expect(sum(page)).toHaveText('3×3');
  await expect(answer(page)).toHaveText('9');
});

// If they moved, a second click could hit another button than the one that was aimed at. The
// narrowest screen is that of an old, small phone. 32 is letters at twice their usual size, which
// people can set in their browser.
for (const { width, letters } of [
  { width: 320, letters: 16 },
  { width: 320, letters: 32 },
  { width: 1280, letters: 16 },
]) {
  test(`the buttons never move, screen ${width} wide, letters of ${letters}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 });
    await page.addStyleTag({ content: `html { font-size: ${letters}px; }` });
    /** Where each button is, counted from the top of the page, because the page itself may scroll. */
    const places = () =>
      page.getByRole('button').evaluateAll((buttons) =>
        buttons.map((element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return { x, y: y + window.scrollY, width, height };
        }),
      );
    /** No part of an answer may be hidden. A cut-off answer looks like another one. */
    const expectWholeAnswer = async () => {
      const hidden = await answer(page).evaluate((element) => {
        const box = element.closest('p') ?? element;
        return box.scrollHeight > box.clientHeight || box.scrollWidth > box.clientWidth;
      });
      expect(hidden).toBe(false);
    };
    const atFirst = await places();
    expect(atFirst).toHaveLength(18);
    for (const { width, height } of atFirst) {
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    }

    await click(page, '5÷0=');
    await expect(page.getByRole('alert')).not.toBeEmpty();
    expect(await places()).toEqual(atFirst);

    // The longest answers there are: 30 digits, and a rounded one with a long power.
    await page.keyboard.type('C-0.' + '7'.repeat(30) + '=');
    await expect(answer(page)).toHaveText('−0.' + '7'.repeat(30));
    expect(await places()).toEqual(atFirst);
    await expectWholeAnswer();
    await page.keyboard.type('C-.' + '0'.repeat(990) + '7/3=');
    await expect(answer(page)).toHaveText('≈−2.33333333333333×10⁻⁹⁹¹');
    expect(await places()).toEqual(atFirst);
    await expectWholeAnswer();
    // The sum is longer than its place, so its end, where the typing happens, is what shows.
    const isAtEnd = await sum(page).evaluate((element) => {
      const box = element.closest('p') ?? element;
      return box.scrollHeight > box.clientHeight
        ? Math.abs(box.scrollTop + box.clientHeight - box.scrollHeight) < 2
        : false;
    });
    expect(isAtEnd).toBe(true);

    // A long message.
    await click(page, 'C');
    await typeWithoutKey(page, '≈');
    await click(page, '1=');
    await expect(page.getByRole('alert')).toContainText('rounded');
    expect(await places()).toEqual(atFirst);
  });
}

test.describe('on a touch screen', () => {
  // Lower than the page, so that a finger can scroll it.
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 400 } });

  type Finger = { x: number; y: number; id: number };

  /** Gives a way to put fingers down, move them and lift them, one step at a time. */
  async function fingers(page: Page) {
    const devtools = await page.context().newCDPSession(page);
    return {
      on: async (key: string, id: number): Promise<Finger> => {
        // Fingers can only touch what is on the screen.
        await button(page, key).scrollIntoViewIfNeeded();
        const box = await button(page, key).boundingBox();
        if (!box) throw new Error(`there is no button ${key}`);
        return { x: box.x + box.width / 2, y: box.y + box.height / 2, id };
      },
      /** For a start or a move: every finger that is down. For the end: those that lift. */
      send: (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) =>
        devtools.send('Input.dispatchTouchEvent', { type, touchPoints }),
    };
  }

  test('no keyboard is asked for on the screen, because the buttons are there', async ({
    page,
  }) => {
    await button(page, '7').tap();
    await expect(sum(page)).toHaveText('7');
    await expect(page.locator('input:focus')).toHaveCount(0);
  });

  // A tablet can have a keyboard with real keys.
  test('Enter means = after typing or tapping, also when Tab was on a button', async ({ page }) => {
    await button(page, '7').focus();
    await page.keyboard.type('1+1');
    await page.keyboard.press('Enter');
    await expect(answer(page)).toHaveText('2');
    await button(page, 'C').focus();
    for (const key of '3+4') await button(page, key).tap();
    await page.keyboard.press('Enter');
    await expect(answer(page)).toHaveText('7');
    await expect(page.locator('input:focus')).toHaveCount(0);
  });

  test('the letter å is not lost, although its number is that of a composed character', async ({
    page,
  }) => {
    // Lost, 1å2 would become 12.
    await page.keyboard.type('1');
    await page.locator('body').dispatchEvent('keypress', { key: 'å', keyCode: 229 });
    await page.keyboard.type('2=');
    await expect(sum(page)).toHaveText('1å2');
    await expect(answer(page)).toBeEmpty();
  });

  test('each tap counts once', async ({ page }) => {
    for (const key of '7×8=') await button(page, key).tap();
    await expect(sum(page)).toHaveText('7×8');
    await expect(answer(page)).toHaveText('56');
  });

  // Quick typing with two thumbs does this. Browsers send no click then, so 12 would become nothing.
  // Which finger lifts first says nothing: 12 must not become 21 either.
  for (const lifted of ['first', 'second']) {
    test(`two taps that overlap both count, in order, if the ${lifted} lifts first`, async ({
      page,
    }) => {
      const { on, send } = await fingers(page);
      const [first, second] = [await on('1', 1), await on('2', 2)];
      await send('touchStart', [first]);
      await send('touchStart', [first, second]);
      await send('touchEnd', [lifted === 'first' ? first : second]);
      await send('touchEnd', []);
      await button(page, '3').tap();
      await expect(sum(page)).toHaveText('123');
    });
  }

  test('a slide while a thumb rests on the screen adds nothing to the next tap', async ({
    page,
  }) => {
    // Everything fits, so nothing scrolls away from under the fingers.
    await page.setViewportSize({ width: 360, height: 740 });
    const { on, send } = await fingers(page);
    const slid = await on('8', 2);
    const tapped = await on('1', 3);
    // On the texts, above the buttons.
    const thumb = { x: 200, y: 10, id: 1 };
    await send('touchStart', [thumb]);
    await send('touchStart', [thumb, slid]);
    for (let step = 1; step <= 10; step++) {
      await send('touchMove', [thumb, { ...slid, x: slid.x + 10 * step }]);
    }
    await send('touchEnd', [slid]);
    await send('touchStart', [thumb, tapped]);
    await send('touchEnd', [tapped]);
    await send('touchEnd', []);
    await expect(sum(page)).toHaveText('1');
  });

  // `moves` is how far each finger goes at each step. The last part proves that the browser really
  // did scroll or zoom, or the test would prove nothing.
  for (const { gesture, keys, moves, proof } of [
    { gesture: 'scrolling', keys: '8', moves: [[0, -10]], proof: () => window.scrollY > 0 },
    { gesture: 'sliding off a button', keys: '8', moves: [[10, 0]], proof: () => true },
    {
      gesture: 'zooming with two fingers',
      keys: '46',
      moves: [
        [-5, 0],
        [5, 0],
      ],
      proof: () => (window.visualViewport?.scale ?? 1) > 1,
    },
  ]) {
    test(`${gesture} presses nothing`, async ({ page }) => {
      const { on, send } = await fingers(page);
      const down: Finger[] = [];
      for (const [index, key] of [...keys].entries()) down.push(await on(key, index + 1));
      for (let count = 1; count <= down.length; count++) {
        await send('touchStart', down.slice(0, count));
      }
      for (let step = 1; step <= 10; step++) {
        const moved = down.map((finger, index) => {
          const [x = 0, y = 0] = moves[index] ?? [];
          return { ...finger, x: finger.x + x * step, y: finger.y + y * step };
        });
        await send('touchMove', moved);
      }
      await send('touchEnd', []);
      await expect.poll(() => page.evaluate(proof)).toBe(true);
      await expect(sum(page)).toBeEmpty();
    });
  }
});

test('typing 0.1 + 0.2 and Enter shows exactly 0.3', async ({ page }) => {
  await page.keyboard.type('0.1+0.2');
  await expect(sum(page)).toHaveText('0.1+0.2');
  await page.keyboard.press('Enter');
  await expect(answer(page)).toHaveText('0.3');
});

test('every button puts in what it says', async ({ page }) => {
  await click(page, '−9876543210.5÷4×3−2+1');
  await expect(sum(page)).toHaveText('−9876543210.5÷4×3−2+1');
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
  await button(page, '7').focus();
  await page.keyboard.press('Enter');
  await expect(sum(page)).toHaveText('7');
  await expect(answer(page)).toBeEmpty();
  // It stays selected, so that a person can go on from there.
  await expect(button(page, '7')).toBeFocused();
});

test('Enter means = again after typing or clicking, also when Tab was on a button', async ({
  page,
}) => {
  // Pressing the 7 again would leave 1+17 without an answer, and pressing C would lose the sum.
  await button(page, '7').focus();
  await page.keyboard.type('1+1');
  await page.keyboard.press('Enter');
  await expect(answer(page)).toHaveText('2');
  await button(page, 'C').focus();
  await click(page, '3+4');
  await page.keyboard.press('Enter');
  await expect(answer(page)).toHaveText('7');
});

test('Space on a button reached with Tab presses that button, and adds no space', async ({
  page,
}) => {
  await button(page, '7').focus();
  await page.keyboard.press('Space');
  await page.keyboard.type('+1');
  await expect(sum(page)).toHaveText('7+1');
});

test('a character typed by its number, as Windows allows, is not lost', async ({ page }) => {
  // Alt and 0247 on the number pad types ÷. It arrives as a character without a key of its own, so
  // it is sent that way here. Lost, 6÷2+1 would be answered as 62+1.
  await page.keyboard.type('6');
  await typeWithoutKey(page, '÷');
  await page.keyboard.type('2+1');
  await page.keyboard.press('Enter');
  await expect(sum(page)).toHaveText('6÷2+1');
  await expect(answer(page)).toHaveText('4');
});

test('a sum on the number pad, with Num Lock off and on', async ({ page }) => {
  // Without Shift, the test browser acts as if Num Lock is off: 7 is Home, and 1 is End.
  for (const key of ['7', '1', 'Subtract', '2', 'Enter']) await page.keyboard.press(`Numpad${key}`);
  await expect(sum(page)).toHaveText('71-2');
  await expect(answer(page)).toHaveText('69');
  await page.keyboard.press('Escape');
  for (const key of ['Shift+Numpad7', 'Shift+NumpadDecimal', 'Shift+Numpad5', 'NumpadMultiply']) {
    await page.keyboard.press(key);
  }
  await page.keyboard.type('2=');
  await expect(sum(page)).toHaveText('7.5*2');
  await expect(answer(page)).toHaveText('15');
});

test('Delete and Escape work, also when a button was reached with Tab', async ({ page }) => {
  await button(page, '7').focus();
  await page.keyboard.type('123');
  await page.keyboard.press('Delete');
  await expect(sum(page)).toHaveText('12');
  await page.keyboard.press('Escape');
  await expect(sum(page)).toBeEmpty();
});

// The Windows symbol panel, dictation and some keyboards on a screen do this. `insertText` puts text
// in the page without any key press.
test('characters that arrive without a key press are not lost', async ({ page }) => {
  await page.keyboard.type('6');
  await page.keyboard.insertText('÷');
  await page.keyboard.type('2+1');
  await expect(sum(page)).toHaveText('6÷2+1');
  // Also after clicking a button, and after clicking next to them.
  await click(page, '+');
  await page.keyboard.insertText('5');
  await page.getByRole('heading').click();
  await page.keyboard.insertText('−');
  await page.keyboard.type('1');
  // Undo and redo must not bring any of it back a second time.
  for (const keys of ['ControlOrMeta+z', 'ControlOrMeta+Shift+z', 'ControlOrMeta+y']) {
    await page.keyboard.press(keys);
    await expect(sum(page)).toHaveText('6÷2+1+5−1');
  }
  await page.keyboard.insertText('=');
  await expect(answer(page)).toHaveText('8');
});

test('characters that are put together first, as in Japanese, count once', async ({ page }) => {
  const devtools = await page.context().newCDPSession(page);
  await page.keyboard.type('4+');
  for (const text of ['１', '１２']) {
    await devtools.send('Input.imeSetComposition', { text, selectionStart: 0, selectionEnd: 0 });
  }
  await expect(sum(page)).toHaveText('4+');
  await devtools.send('Input.insertText', { text: '１２' });
  await expect(sum(page)).toHaveText('4+12');
  // The key that ends it must not work the sum out or clear it as well. Safari reports that key a
  // moment too late, and marks it only with the number 229.
  for (const key of ['Enter', 'Escape']) {
    await page.locator('input').dispatchEvent('keydown', { key, keyCode: 229 });
  }
  await expect(sum(page)).toHaveText('4+12');
  await expect(answer(page)).toBeEmpty();
  // A key for accents, such as ^, has that number on a Mac too. Lost, 2^3 would become 23.
  await page.locator('input').dispatchEvent('keydown', { key: 'Dead', keyCode: 229 });
  await expect(sum(page)).toHaveText('4+12?');
});

test.describe('copying and pasting', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  const copied = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

  async function paste(page: Page, text: string) {
    await page.evaluate((text) => navigator.clipboard.writeText(text), text);
    await page.keyboard.press('ControlOrMeta+v');
  }

  /** Copies everything on another page, as a person would, and pastes it. */
  async function pasteFrom(page: Page, html: string) {
    const other = await page.context().newPage();
    await other.setContent(html);
    await other.keyboard.press('ControlOrMeta+a');
    await other.keyboard.press('ControlOrMeta+c');
    await other.close();
    await page.keyboard.press('ControlOrMeta+v');
  }

  test('a pasted sum is worked out after Enter, also when Tab was on a button', async ({
    page,
  }) => {
    await button(page, '7').focus();
    await paste(page, ' 0.1 + 0.2\n');
    await expect(sum(page)).toHaveText('0.1 + 0.2');
    await page.keyboard.press('Enter');
    await expect(answer(page)).toHaveText('0.3');
  });

  test('pasted text never joins the sum that is there', async ({ page }) => {
    // Otherwise the answer would be that of 5/01+2.
    await page.keyboard.type('5/0=');
    await paste(page, '1+2');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alert')).not.toBeEmpty();
    await expect(answer(page)).toBeEmpty();
  });

  for (const [what, html] of [
    ['raised digits', '<p>2<sup>3</sup>+1</p>'],
    ['a raised minus', '<p>10<span style="position: relative; top: -0.5em">-3</span></p>'],
    ['a price with small cents', '<p>12<small>99</small></p>'],
    ['a picture', '<p>2<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="9">3</p>'],
    [
      'a picture in front',
      '<p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="9">5+2</p>',
    ],
    ['something crossed out', '<p><del>20</del>15</p>'],
    ['two cells', '<table><tr><td>5</td><td>-3</td></tr></table>'],
    ['two lines', '<p>1+2</p><p>-3+4</p>'],
  ] as const) {
    test(`text from a page with ${what} is refused`, async ({ page }) => {
      await pasteFrom(page, html);
      await expect(page.getByRole('alert')).toContainText('Press C');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('alert')).not.toBeEmpty();
      await expect(answer(page)).toBeEmpty();
    });
  }

  // A browser under test cannot copy from another program, so this hands the page what it would get.
  test('raised digits from a program without HTML are refused', async ({ page }) => {
    await page.evaluate(() => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', '103+1');
      clipboardData.setData('text/rtf', '{\\rtf1 10\\super 3\\nosupersub +1}');
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true }));
    });
    await expect(page.getByRole('alert')).toContainText('looks different');
    await page.keyboard.press('Enter');
    await expect(answer(page)).toBeEmpty();
  });

  test('a number from a page or a table is read', async ({ page }) => {
    for (const html of [
      '<p>Total</p><style>p { display: none }</style><b>1234.56</b>',
      '<table><tr><td style="border: 1px solid">1234.56</td></tr></table>',
    ]) {
      await pasteFrom(page, html);
      await page.keyboard.type('+1=');
      await expect(answer(page)).toHaveText('1235.56');
      await page.keyboard.press('Escape');
    }
  });

  test('a double-click copies the whole answer, with its − or ≈', async ({ page }) => {
    await click(page, '1−4=');
    await answer(page).dblclick();
    await page.keyboard.press('ControlOrMeta+c');
    expect(await copied(page)).toBe('−3');
    await click(page, 'C1÷3=');
    await answer(page).dblclick();
    await page.keyboard.press('ControlOrMeta+c');
    expect(await copied(page)).toBe('≈0.333333333333333');
    // Pasted without the ≈, ×3 would make it 0.999999999999999.
    await click(page, 'C');
    await page.keyboard.press('ControlOrMeta+v');
    await click(page, '×3=');
    await expect(page.getByRole('alert')).toContainText('rounded');
  });

  test('a sign from the symbol panel still arrives after the answer was copied', async ({
    page,
  }) => {
    await click(page, '1÷4=');
    await answer(page).dblclick();
    await page.keyboard.press('ControlOrMeta+c');
    await expect(page.locator('input')).toBeFocused();
    expect(await copied(page)).toBe('0.25');
    await page.keyboard.insertText('×');
    await page.keyboard.type('5=');
    await expect(answer(page)).toHaveText('1.25');
    // Also when something is still selected while a button is clicked.
    await page.getByRole('heading').dblclick();
    await click(page, '+');
    await page.keyboard.insertText('1');
    await expect(sum(page)).toHaveText('1.25+1');
  });

  test('without a mouse, the whole page can still be selected and copied', async ({ page }) => {
    await page.evaluate(() => navigator.clipboard.writeText('from another test'));
    await page.keyboard.type('1/4=');
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('ControlOrMeta+c');
    expect(await copied(page)).toContain('0.25');
    await page.keyboard.type('5+1=');
    await expect(answer(page)).toHaveText('6');
  });
});

test('shortcuts of the browser, such as zoom and reload, stay with the browser', async ({
  page,
}) => {
  await page.evaluate(() => {
    window.addEventListener('keydown', (event) => {
      event.stopImmediatePropagation();
      document.body.dataset.taken = `${event.key} ${event.defaultPrevented}`;
      // Now that it is written down, keep the browser from really doing it.
      event.preventDefault();
    });
  });
  for (const key of ['+', '-', '0', 'c', 'r', 'v', 'z', 'Enter']) {
    await page.keyboard.press(`Control+${key}`);
    await expect(page.locator('body')).toHaveAttribute('data-taken', `${key} false`);
  }
  await page.keyboard.press('F5');
  await expect(page.locator('body')).toHaveAttribute('data-taken', 'F5 false');
  await expect(sum(page)).toBeEmpty();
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
