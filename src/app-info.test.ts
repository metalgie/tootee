import { expect, test } from 'vitest';
import { APP_NAME } from './app-info';

test('the app is called tootee, in lower case', () => {
  expect(APP_NAME).toBe('tootee');
});
