# 6. Every past sum is stored by itself, without its answer

**Date:** 2026-12-27. **Status:** accepted.

## Context

Past sums have to be there after closing tootee, until the person clears them. Once people have a
history, changing how it is stored means converting it on every device, so this is hard to undo.

What can go wrong: stored data gets damaged, the browser blocks saving or has no room, and two tootee
windows are open at once. Pages on the same web address (all of metalgie.github.io) share one place of
about 5 million characters. Three ways were weighed:

- **One long list under one name.** Simple, but damage in one spot can cost the whole list, and each
  window writes all of it. A window with an old list would wipe the other's sums, or bring back what was
  cleared.
- **The browser's database, IndexedDB.** Made for much more data. It answers later instead of at once,
  so tootee would open empty and fill in afterwards, for a list that does not need it.
- **One name for each sum,** in the same simple storage as before (`localStorage`).

## Decision

One name for each sum. The name is `tootee:sum:<number>:<random>` and the value is the sum as typed,
such as `0.1+0.2`, with its lines if it was carried on (`0004-carrying-on.md`).

- **The number gives the order.** A new sum gets one more than the highest. A clock could be set back,
  and then new sums would count as old. No time is stored.
- **The random part keeps two windows apart** if both pick the same number at the same moment.
- **No answers are stored.** They are worked out again on opening. So damaged data can never show a
  wrong answer, only the right answer to another sum or nothing.
- **What cannot be read is not shown, and not deleted either.** It could come from a newer version.
- **The last sum of earlier versions stays where it is,** under `tootee:last-sum`, and counts as sum
  number 0. Moving it could lose it halfway.
- **Clearing removes every name that is tootee's,** also damaged ones. Windows never write anything
  but their own new sum, so nothing comes back.
- **The newest 1000 are kept.** The owner chose "until the person clears it", so this is only a guard:
  1000 sums of the longest kind, 1000 characters each, take about a fifth of the shared place.

Opening with a full history was measured in Chromium, as the time until something shows:

| history                  | this computer | slowed down 6 times, as a weak phone |
| ------------------------ | ------------- | ------------------------------------ |
| empty                    | 16 ms         | 56 ms                                |
| 1000 everyday sums       | 32 ms         | 208 ms                               |
| 1000 of the longest sums | 96 ms         | 732 ms                               |

A key press took at most 6 ms in all of these.

What people see:

- **Clearing asks once,** instead of offering an undo afterwards. Someone who clears wants the sums gone,
  and an undo would have to keep them for a while. The keyboard starts on "Keep it", the second half of a
  double-click does not count, and "Yes" is not where "Clear history" was.
- **Clearing also takes a finished sum off the screen,** in every window, because it is part of the
  history. An unfinished one stays.
- **Picking a past sum shows it as if it was just finished.** Everything then works as it always does
  after an answer: a sign carries on exactly, and Backspace opens the sum to change it. It replaces what
  was on the screen, also an unfinished sum. Picking does not add or move an entry.

## Consequences

- If the browser cannot save, the sums stay on the screen until tootee closes, and a message says so.
- A window finds out about a clear by seeing that none of its earlier sums are left. That works however
  late it looks, because the random part makes every new name different.
- Safari deletes what a page has stored after seven days of browsing without visiting that page, unless
  it is installed. Look at this again when tootee comes to Mac and iPhone.
- After 1000 sums, the oldest goes when a new one comes. The number is `MOST_SUMS` in `src/history.ts`.
- If the math ever reads a sum differently than today, old entries get other answers. Then the value
  needs a mark that says which rules it was typed under.
- Showing when a sum was done is not possible for sums that are stored already.
