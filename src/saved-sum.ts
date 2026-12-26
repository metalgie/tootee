// Remembers the last finished sum in the browser, on this device only.
import { calculate } from './math/calculate';

/** Other pages on the same web address share this storage, so the name says whose it is. */
const KEY = 'tootee:last-sum';

// Asking for the storage can itself fail when a person has blocked it. So it is passed in as
// something to call, and called only inside `try`.
const browserStorage = () => localStorage;

export function saveSum(sum: string, getStorage = browserStorage): void {
  try {
    getStorage().setItem(KEY, sum);
  } catch {
    // Blocked or full. The calculator still works, it just will not remember.
  }
}

/**
 * The saved sum with its answer, or nothing if there is none or it is damaged.
 *
 * Only the sum is stored. The answer is worked out again, so damaged data can never show a wrong one.
 */
export function loadSum(getStorage = browserStorage): { sum: string; answer: string } | undefined {
  try {
    const sum = getStorage().getItem(KEY);
    if (sum === null) return undefined;
    const outcome = calculate(sum);
    return 'answer' in outcome ? { sum, answer: outcome.answer } : undefined;
  } catch {
    return undefined;
  }
}
