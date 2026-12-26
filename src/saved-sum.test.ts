// Saved data can be missing, damaged or blocked. None of that may stop the page from opening.
import { expect, test } from 'vitest';
import { loadSum, saveSum } from './saved-sum';

/** A pretend browser storage that lives only in this test. */
function fakeStorage(): Storage {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  } as Storage;
}

/** What a browser does when the person has blocked saving: every use is an error. */
const blocked = (): Storage => {
  throw new Error('blocked');
};

test('a saved sum comes back with its answer', () => {
  const storage = fakeStorage();
  saveSum('0.1+0.2', () => storage);
  expect(loadSum(() => storage)).toEqual({ sum: '0.1+0.2', answer: '0.3' });
});

test('a sum carried on from a rounded answer comes back exact', () => {
  const storage = fakeStorage();
  saveSum('1÷3\n×3', () => storage);
  expect(loadSum(() => storage)).toEqual({ sum: '1÷3\n×3', answer: '1' });
});

// Every sum an earlier version could save: first two numbers with a + between them,
// later any sum on one line.
test.each([
  ['0.1+0.2', '0.3'],
  [' 007 + .5 ', '7.5'],
  ['5×-2/3 - 1', '≈−4.33333333333333'],
  ['1÷3', '≈0.333333333333333'],
  ['9'.repeat(998) + '+1', '1×10⁹⁹⁸'],
])('a sum saved by an earlier version still opens (case %#)', (sum, answer) => {
  const storage = fakeStorage();
  storage.setItem('tootee:last-sum', sum);
  expect(loadSum(() => storage)).toEqual({ sum, answer });
});

test('nothing saved gives nothing back', () => {
  const storage = fakeStorage();
  expect(loadSum(() => storage)).toBeUndefined();
});

test.each(['', 'garbage', '{"half":', '0.1+', '9'.repeat(1_000_000)])(
  'damaged saved data gives nothing back (case %#)',
  (damaged) => {
    const storage = fakeStorage();
    saveSum(damaged, () => storage);
    expect(loadSum(() => storage)).toBeUndefined();
  },
);

test('blocked storage is survived, both saving and loading', () => {
  expect(() => saveSum('1+1', blocked)).not.toThrow();
  expect(loadSum(blocked)).toBeUndefined();
});
