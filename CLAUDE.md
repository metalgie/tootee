# tootee: guide for Claude

tootee is a free, beautiful calculator that works offline. The owner is new to coding: explain why
before what, in plain words, and comment the code generously. The owner decides, Claude codes.

## Read first

- `docs/SPEC.md`: what we are building. `docs/ARCHITECTURE.md`: the map.
- GitHub Issues and the project board: what is next. There is no other list.
- `CONTRIBUTING.md`: the loop and the review levels. `docs/adr/`: why things are as they are.

## Commands

- `npm run dev`: run it
- `npm run format`: fix formatting. `npm run format:check`: only check it
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`: exactly as CI runs them
- `npm run test:browser`: builds the page, then tests it in a real browser, offline too. The first
  time, get the browser with `npx playwright install chromium`
- Never start the whole Chromium or Edge with a new profile here (`channel`, `--headed`, `--debug`, `--ui`):
  each start counts as a wrong Windows password, which can lock the owner's account. Use
  Playwright's default headless browser. The one test that needs the whole one runs only on GitHub

## Non-negotiable

- Every answer is right. The math is sensitive code and always gets the stricter review level.
- Never run typed input as code. No raw HTML, no secrets in git.
- A new behaviour starts with a test that fails.
- Pressing a key always feels instant, however rich the animation is. Respect reduced motion.
- Nothing is done without proof: a run, a screenshot or a green check.
- Commits are signed off (`git commit -s`) as `metalgie`, with GitHub's no-reply address. Never
  put the owner's real name or email in the repository.

## How we work (the owner's picks, 2026-12-27)

- Parts of at most two to three hours, one session per part, one at a time. The session that holds
  the plan reads each part's diff and tells the owner in plain words what happened.
- Autopilot: make routine choices, record why, and keep going.
- **Always ask the owner before:** spending money, deleting work for good, releasing to the public
  page, or adding tracking or ads. Also ask for secrets, a change of the repository's visibility,
  and choices about what the product is, such as the design.
- A session merges its own pull request once it is reviewed and the checks are green. Merging is
  not releasing: nothing merged may publish the page by itself.
- The same failure twice: stop, read the whole error, and change the approach or ask.
- Reviews run one step at a time in the session. No helper agents without the owner's yes for that
  round.

| moment                                                              | skill             | level or scope                 |
| ------------------------------------------------------------------- | ----------------- | ------------------------------ |
| a part is finished                                                  | `code-review`     | the table in `CONTRIBUTING.md` |
| a part touched typed input, saved history, a dependency or a secret | `security-review` | the part's diff                |
| before a merge, because the page is online                          | `security-review` | the whole branch               |
| the math is finished                                                | none              | break it on purpose, see red   |

## Where things go

Build output in `dist/`, browser test output in `test-results/` and `playwright-report/`. Git
ignores all three.
