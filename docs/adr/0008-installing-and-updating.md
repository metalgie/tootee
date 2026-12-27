# 8. The browser installs tootee, and a new version waits until every window is closed

**Date:** 2026-12-27. **Status:** accepted.

## Context

tootee must be installable on Windows, open without internet, and get new versions without losing the history
or disturbing somebody in the middle of a sum. Three things were open: how people find out that it can be
installed, when a new version takes over, and what the icon looks like where it is tiny.

## Decision

**A small Install button appears above the watch, only while the browser offers installing.** Edge and Chrome
have a button of their own, but it is easy to miss. Ours sits in the empty corner opposite the name, so it
moves nothing. It is gone in the installed app and after an answer to the browser's question. No message ever
asks people to install.

**A new version waits until every tootee window is closed.** It is never announced, because there is nothing
to decide. The first visit counts too (`clientsClaim`): a test showed that a new version did not wait for that
window. If a download breaks off, the old version stays whole, and the browser tries again later.

**Windows shrinks the large icon itself,** as installing it for real showed. It ignores separate small ones. So
the icon has a large gold = and a wide steel edge, which are still there at 16 pixels. Only the tab of a
browser gets a simpler drawing.

**The `id` in the manifest is `/tootee/`, for good.** It is how a browser recognises the installed app.

## Consequences

- Somebody who never closes tootee keeps the old version. A repair of a wrong answer would reach them late.
  If that ever matters, a quiet "new version" sign is the next step.
- Every version must be able to read the history that earlier versions stored.
- **Another address means installing again,** and the history does not move along, because browsers keep it
  per address.
- Safari and Firefox do not tell a page that it can be installed, so they show no button. `README.md` helps.
- The install tests need the whole Chromium. The cut-down one says that anything can be installed.
