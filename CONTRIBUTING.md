# Contributing

How a change gets into tootee. Anyone may suggest one; only the maintainer's side accepts it.

## The loop

1. Pick an issue from the board's Next column. If there is none, write the issue first.
2. Branch from `main`: `feat/<slug>`, `fix/<slug>`, `docs/<slug>` or `chore/<slug>`.
3. Write a test that fails, then the change that makes it pass.
4. Run what GitHub runs: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`,
   `npm run build` and `npm run test:browser`. `npm run format` fixes the formatting. The browser
   tests need a browser of their own: get it once with `npx playwright install chromium`.
   One test needs the whole browser and runs only on GitHub, so it shows as skipped on your computer.
   Never start the whole Chromium or Edge from a test or a script on Windows (`channel`,
   `--headed`, `--debug`, `--ui` or `headless: false`): each new profile counts as one wrong Windows
   password, and that can lock the account.
5. Commit with `git commit -s`. The `-s` signs it off: you confirm you may share the code under
   the MIT licence, as the [Developer Certificate of Origin](https://developercertificate.org)
   describes.
6. Open a pull request that says what and why, with `Fixes #<issue>`.
7. Once the checks are green and the change is reviewed, it is squashed into `main` and the branch
   is deleted.

## Rules

- Small pull requests: a few hundred lines at most. Split anything larger.
- A rule worth keeping becomes a lint, a test or a CI step.
- One home per fact: work in Issues, decisions in `docs/adr/`, the map in `docs/ARCHITECTURE.md`,
  how-to in the README and here, intent in `docs/SPEC.md`.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org) (`feat:`,
  `fix:`, `docs:`, `chore:`, `refactor:`, `test:`). The body says why.
- Dates are written `YYYY-MM-DD`.
- Never run typed input as code, never put secrets in git, and check all input from outside.

## Review

Every finished change is reviewed before the next one starts. The level depends on how sensitive
and how big it is, measured with `git diff --stat`:

|                                                          | small  | medium | large |
| -------------------------------------------------------- | ------ | ------ | ----- |
| sensitive: the math, saved history, security, file tools | high   | max    | max   |
| ordinary: everything else                                | medium | high   | max   |

Small is under 50 lines in one file. Large is over 500 lines or more than 10 files. Lockfiles do
not count. A Markdown-only change needs no review.

- Each finding gets a test that fails first, or a written reason why nothing needs to change.
- A round of fixes is reviewed one level lower, never below medium. After two rounds that still
  turn up problems, stop and tell the owner.
- Once the math is finished, its code is broken on purpose to prove that the tests notice. Do it
  again after changing how the math works. StrykerJS plants the mistakes. It is not one of the
  project's packages, because it brings about 150 more for a check that is rarely needed:
  `npm install --no-save @stryker-mutator/core@10.2.0 @stryker-mutator/vitest-runner@10.2.0`, then
  `npx stryker run --testRunner vitest --mutate 'src/math/*.ts,!src/math/*.test.ts' --reporters clear-text`,
  and `npm ci` to remove it. Each mistake that survives needs a test, or a reason why it changes
  nothing a person could see. The pull request that closed issue 5 gives the reasons for the 11 that
  survived then.
