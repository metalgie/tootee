// Saved data can be missing, damaged, blocked or full. None of that may stop the page from opening,
// cost another sum, or show a wrong answer.
import { describe, expect, test } from 'vitest';
import {
  addSum,
  clearHistory,
  isCleared,
  loadHistory,
  MOST_SUMS,
  NOTHING_YET,
  type History,
} from './history';
import { calculate } from './math/calculate';

/** A pretend browser storage that lives only in this test. `room` is how many characters fit. */
function fakeStorage({ room = Infinity } = {}) {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    key: (index: number) => [...items.keys()][index] ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (key.length + value.length > room) throw new Error('full');
      items.set(key, value);
    },
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
  } satisfies Storage;
}

/** What a browser does when the person has blocked saving: every use is an error. */
const blocked = (): Storage => {
  throw new Error('blocked');
};

/** Finishes some sums in one window, the first one first. */
function add(storage: Storage, sums: string[], from: History = NOTHING_YET) {
  return sums.reduce((history, sum) => {
    const outcome = calculate(sum);
    if (!('answer' in outcome)) throw new Error(`${sum} has no answer`);
    return addSum(history, { sum, answer: outcome.answer }, () => storage);
  }, from);
}

const load = (storage: Storage, before?: History) => loadHistory(before, () => storage);
const sumsIn = ({ past }: History) => past.map(({ sum }) => sum);
const keysOf = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, index) => String(storage.key(index)));

test('sums come back with their answers, newest first', () => {
  const storage = fakeStorage();
  // More than ten, because 10 comes before 9 when they are compared as text.
  const sums = Array.from({ length: 12 }, (_, index) => `${index}+0.2`);
  const shown = add(storage, sums);
  const { past, isKept } = load(storage);
  expect(past.map(({ sum, answer }) => [sum, answer])).toEqual(
    sums.map((sum, index) => [sum, `${index}.2`]).reverse(),
  );
  expect(isKept).toBe(true);
  // What the screen showed all along is what comes back.
  expect(shown).toEqual({ past, isKept });
});

test('the same sum twice is two entries', () => {
  const storage = fakeStorage();
  add(storage, ['1+1', '1+1']);
  expect(sumsIn(load(storage))).toEqual(['1+1', '1+1']);
  expect(new Set(load(storage).past.map(({ id }) => id)).size).toBe(2);
});

test('a sum carried on from a rounded answer comes back exact', () => {
  const storage = fakeStorage();
  add(storage, ['1÷3\n×3']);
  expect(load(storage).past).toEqual([expect.objectContaining({ sum: '1÷3\n×3', answer: '1' })]);
});

test('only the sum is stored, never the answer', () => {
  const storage = fakeStorage();
  add(storage, ['1÷3']);
  expect(keysOf(storage).map((key) => storage.getItem(key))).toEqual(['1÷3']);
});

test('nothing saved gives an empty history', () => {
  expect(load(fakeStorage())).toEqual({ past: [], isKept: true });
});

describe('the last sum of an earlier version', () => {
  // Every sum an earlier version could save: first two numbers with a + between them, later any sum
  // on one line, and then sums with several lines.
  test.each([
    ['0.1+0.2', '0.3'],
    [' 007 + .5 ', '7.5'],
    ['5×-2/3 - 1', '≈−4.33333333333333'],
    ['1÷3', '≈0.333333333333333'],
    ['1÷3\n×3', '1'],
    ['9'.repeat(998) + '+1', '1×10⁹⁹⁸'],
  ])('is the first entry (case %#)', (sum, answer) => {
    const storage = fakeStorage();
    storage.setItem('tootee:last-sum', sum);
    expect(load(storage).past).toEqual([expect.objectContaining({ sum, answer })]);
    add(storage, ['1+1', '2+2'], load(storage));
    expect(sumsIn(load(storage))).toEqual(['2+2', '1+1', sum]);
  });

  test('is cleared too', () => {
    const storage = fakeStorage();
    storage.setItem('tootee:last-sum', '1+1');
    clearHistory(() => storage);
    expect(storage.length).toBe(0);
  });
});

test.each(['', 'garbage', '{"half":', '0.1+', '5÷0', '9'.repeat(1_000_000)])(
  'a damaged entry does not cost the others, and is not shown (case %#)',
  (damaged) => {
    const storage = fakeStorage();
    add(storage, ['1+1', '2+2', '3+3']);
    const key = keysOf(storage).find((key) => storage.getItem(key) === '2+2') ?? '';
    storage.setItem(key, damaged);
    expect(sumsIn(load(storage))).toEqual(['3+3', '1+1']);
    add(storage, ['4+4']);
    expect(sumsIn(load(storage))).toEqual(['4+4', '3+3', '1+1']);
  },
);

test('a damaged name, or something another page saved, is left out and does no harm', () => {
  const storage = fakeStorage();
  const names = ['tootee:sum:', 'tootee:sum:x:y', 'tootee:sum:-1:a', 'tootee:sum:1e9:a', 'tootee'];
  for (const name of [...names, 'another-page']) storage.setItem(name, '9+9');
  add(storage, ['1+1', '2+2']);
  expect(sumsIn(load(storage))).toEqual(['2+2', '1+1']);
});

describe('clearing', () => {
  test('removes everything of the history from the device, and nothing of other pages', () => {
    const storage = fakeStorage();
    storage.setItem('another-page', 'its own');
    storage.setItem('tootee:sum:damaged', '1+');
    storage.setItem('tootee:last-sum', '5');
    add(storage, ['1+1', '2+2', '3+3']);
    expect(clearHistory(() => storage)).toEqual({ past: [], isKept: true });
    expect(keysOf(storage)).toEqual(['another-page']);
    expect(load(storage).past).toEqual([]);
  });

  test('holds: a sum finished later is alone', () => {
    const storage = fakeStorage();
    add(storage, ['1+1', '2+2']);
    add(
      storage,
      ['3+3'],
      clearHistory(() => storage),
    );
    expect(sumsIn(load(storage))).toEqual(['3+3']);
  });
});

describe('two windows', () => {
  test('keep each other’s sums', () => {
    const storage = fakeStorage();
    let one = load(storage);
    let two = load(storage);
    one = add(storage, ['1+1'], one);
    two = add(storage, ['2+2'], two);
    one = add(storage, ['3+3'], one);
    expect(sumsIn(load(storage, two))).toEqual(['3+3', '2+2', '1+1']);
    expect(load(storage, one)).toEqual(load(storage, two));
  });

  test('do not bring back what the other one cleared', () => {
    const storage = fakeStorage();
    const other = add(storage, ['1+1', '2+2']);
    clearHistory(() => storage);
    expect(load(storage, other).past).toEqual([]);
    add(storage, ['3+3'], other);
    expect(sumsIn(load(storage, other))).toEqual(['3+3']);
  });

  test('finishing at the same moment both count', () => {
    const storage = fakeStorage();
    // Neither window sees yet what the other one has just saved.
    const unaware = () => ({
      ...storage,
      length: 0,
    });
    for (const sum of ['1+1', '2+2']) addSum(NOTHING_YET, { sum, answer: '' }, unaware);
    expect(sumsIn(load(storage)).sort()).toEqual(['1+1', '2+2']);
  });
});

test('an answer is not taken from before if the sum has changed', () => {
  const storage = fakeStorage();
  storage.setItem('tootee:last-sum', '1+1');
  const before = load(storage);
  storage.setItem('tootee:last-sum', '2+2');
  expect(load(storage, before).past[0]).toMatchObject({ sum: '2+2', answer: '4' });
});

test(`the newest ${MOST_SUMS} are kept, on the screen and on the device`, () => {
  const storage = fakeStorage();
  storage.setItem('tootee:last-sum', '7');
  const sums = Array.from({ length: MOST_SUMS + 2 }, (_, index) => `${index}+1`);
  const shown = add(storage, sums, load(storage));
  expect(storage.length).toBe(MOST_SUMS);
  expect(sumsIn(load(storage))).toEqual(sums.slice(2).reverse());
  expect(sumsIn(shown)).toEqual(sums.slice(2).reverse());
});

test('blocked storage is survived, and the sums stay until the window closes', () => {
  expect(loadHistory(undefined, blocked)).toEqual({ past: [], isKept: false });
  const one = addSum(NOTHING_YET, { sum: '1+1', answer: '2' }, blocked);
  const two = addSum(one, { sum: '1+1', answer: '2' }, blocked);
  expect(two).toMatchObject({ past: [{ sum: '1+1' }, { sum: '1+1' }], isKept: false });
  expect(two.past[0]?.id).not.toBe(two.past[1]?.id);
  expect(loadHistory(two, blocked)).toEqual(two);
  expect(clearHistory(blocked)).toEqual({ past: [], isKept: false });
});

test('full storage is survived, and says that not everything is kept', () => {
  const storage = fakeStorage({ room: 100 });
  const long = '1+'.repeat(100) + '1';
  const history = add(storage, ['1+1', long, '2+2']);
  expect(sumsIn(history)).toEqual(['2+2', long, '1+1']);
  expect(history.isKept).toBe(false);
  expect(sumsIn(load(storage))).toEqual(['2+2', '1+1']);
});

describe('sums that could not be saved', () => {
  const long = '1+'.repeat(100) + '1';

  test('stay in their window when something else changes', () => {
    const storage = fakeStorage({ room: 100 });
    const history = add(storage, ['1+1', long]);
    // Another window adds one that does fit.
    add(storage, ['2+2']);
    const later = load(storage, history);
    expect(sumsIn(later)).toEqual([long, '2+2', '1+1']);
    expect(later.isKept).toBe(false);
    // Also when nothing at all could be saved.
    const nothingSaved = add(fakeStorage({ room: 0 }), ['3+3']);
    expect(load(fakeStorage(), nothingSaved)).toEqual(nothingSaved);
  });

  test('go when the history is cleared in another window', () => {
    const storage = fakeStorage({ room: 100 });
    const history = add(storage, ['1+1', long]);
    clearHistory(() => storage);
    add(storage, ['2+2']);
    expect(load(storage, history)).toMatchObject({ past: [{ sum: '2+2' }], isKept: true });
  });
});

test('a clear is noticed, also when new sums follow it, and nothing else looks like one', () => {
  const storage = fakeStorage();
  const before = add(storage, ['1+1', '2+2']);
  const since = () => isCleared(before.past, load(storage).past);
  expect(since()).toBe(false);
  add(storage, ['3+3']);
  expect(since()).toBe(false);
  // The oldest one is dropped at the limit.
  storage.removeItem(before.past[1]?.id ?? '');
  expect(since()).toBe(false);
  clearHistory(() => storage);
  expect(since()).toBe(true);
  add(storage, ['1+1', '2+2']);
  expect(since()).toBe(true);
  expect(isCleared([], load(storage).past)).toBe(false);
});
