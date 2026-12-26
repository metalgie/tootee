// What every browser test needs: where things are on the page, and how to click them.
import type { Locator, Page } from '@playwright/test';

export const answer = (page: Page) => page.getByTestId('answer');
export const sum = (page: Page) => page.getByTestId('sum');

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

export const button = (page: Page, key: string) =>
  page.getByRole('button', { name: NAMES[key] ?? key, exact: true });

export async function click(page: Page, keys: string) {
  for (const key of keys) await button(page, key).click();
}

/** Where things are, counted from the top of the page, because the page itself may scroll. */
export const placesOf = (things: Locator) =>
  things.evaluateAll((elements) =>
    elements.map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y: y + window.scrollY, width, height };
    }),
  );

/** Where each button of the calculator is. */
export const placesOfButtons = (page: Page) => placesOf(page.locator('.buttons button'));
