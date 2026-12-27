// Remembers the finished sums in the browser, on this device only. It knows nothing about how the list
// looks. Why they are stored this way: docs/adr/0006-storing-the-history.md.
import { calculate } from './math/calculate';

/**
 * Every sum is saved under a name of its own: "tootee:sum:", its number, and something random. So one
 * damaged sum does not cost the others, and two windows never write over each other's sums.
 *
 * Other pages on the same web address share this storage, so the names say whose they are.
 */
const PREFIX = 'tootee:sum:';
/** Earlier versions kept only the last sum, under this name. It counts as sum number 0. */
const OLD_NAME = 'tootee:last-sum';

/** The oldest sums beyond this many are dropped. The ADR says why this number. */
export const MOST_SUMS = 1000;

/** `id` is different for each entry, also when the sums are the same. */
export type PastSum = { id: string; sum: string; answer: string };

/** `past` has the newest sum first. `isKept` is false if some of it will be gone after closing. */
export type History = { past: PastSum[]; isKept: boolean };

export const NOTHING_YET: History = { past: [], isKept: true };

/** How the `id` of a sum starts that could not be saved, so that only this window has it. */
const UNSAVED = 'not saved:';

// Asking for the storage can itself fail when a person has blocked it. So it is passed in as
// something to call, and called only inside `try`.
const browserStorage = (): Storage => localStorage;

const namesIn = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, index) => storage.key(index) ?? '');

/** The number in a name, or nothing if this is not one of our sums. */
function numberOf(name: string): number | undefined {
  if (name === OLD_NAME) return 0;
  const digits = name.startsWith(PREFIX) && /^(\d{1,15}):/.exec(name.slice(PREFIX.length))?.[1];
  return digits ? Number(digits) : undefined;
}

/** Every saved sum, the newest first, without looking yet at whether it is damaged. */
const sumsIn = (storage: Storage) =>
  namesIn(storage)
    .flatMap((name) => {
      const number = numberOf(name);
      return number === undefined ? [] : [{ name, number }];
    })
    // Two windows can have used the same number at the same moment. Then the names decide, so that
    // the order is the same in both.
    .sort((a, b) => b.number - a.number || (a.name < b.name ? 1 : -1));

/**
 * Whether the history was cleared between `before` and `after`: nothing from before is left. An empty
 * `after` is no proof of that, because new sums may have followed.
 */
export function isCleared(before: PastSum[], after: PastSum[]): boolean {
  const left = new Set(after.map(({ id }) => id));
  return before.length > 0 && !before.some(({ id }) => left.has(id));
}

/**
 * Reads the history from the device. `before` is what this window had: it saves working the same
 * answers out again, and it is what is left if the storage is blocked. Sums of this window that could
 * not be saved stay, unless the history was cleared.
 *
 * Only the sums are stored. The answers are worked out again, so damaged data can never show a wrong
 * one. What has no answer is left out, but stays stored: a newer version may be able to read it.
 */
export function loadHistory(before = NOTHING_YET, getStorage = browserStorage): History {
  try {
    const storage = getStorage();
    const known = new Map(before.past.map((entry) => [entry.id, entry]));
    const stored = sumsIn(storage).flatMap(({ name }) => {
      const sum = storage.getItem(name) ?? '';
      const same = known.get(name);
      if (same?.sum === sum) return [same];
      const outcome = calculate(sum);
      return 'answer' in outcome ? [{ id: name, sum, answer: outcome.answer }] : [];
    });
    const isUnsaved = ({ id }: PastSum) => id.startsWith(UNSAVED);
    const wasSaved = before.past.filter((entry) => !isUnsaved(entry));
    const unsaved = isCleared(wasSaved, stored) ? [] : before.past.filter(isUnsaved);
    return { past: [...unsaved, ...stored], isKept: unsaved.length === 0 };
  } catch {
    return { past: before.past, isKept: false };
  }
}

/** Adds a sum that was just finished, on the device and to what this window shows. */
export function addSum(
  before: History,
  { sum, answer }: Omit<PastSum, 'id'>,
  getStorage = browserStorage,
): History {
  const random = Math.random().toString(36).slice(2);
  let id = UNSAVED + random;
  let { isKept } = before;
  try {
    const storage = getStorage();
    const newest = sumsIn(storage)[0]?.number ?? 0;
    const name = `${PREFIX}${newest + 1}:${random}`;
    storage.setItem(name, sum);
    id = name;
    for (const { name } of sumsIn(storage).slice(MOST_SUMS)) storage.removeItem(name);
  } catch {
    // Blocked or full. The calculator still works, and this sum stays until the window closes.
    isKept = false;
  }
  return { past: [{ id, sum, answer }, ...before.past].slice(0, MOST_SUMS), isKept };
}

/** Removes the whole history from the device, damaged sums too. Gives what is left: nothing. */
export function clearHistory(getStorage = browserStorage): History {
  try {
    const storage = getStorage();
    for (const name of namesIn(storage)) {
      if (name === OLD_NAME || name.startsWith(PREFIX)) storage.removeItem(name);
    }
  } catch {
    // Blocked. Then this window never showed what may be stored, only its own sums, and those go.
  }
  return loadHistory(NOTHING_YET, getStorage);
}
