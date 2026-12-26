# Security

How to report a security problem in tootee, and what the project does to avoid them.

## Reporting

Please do not open a public issue. Use **Report a vulnerability** on the repository's
[Security page](https://github.com/metalgie/tootee/security), which only the maintainer can see.
Expect a first answer within a week. The latest version is the only one supported.

## What the project does

- What a person types is read as math, never run as code. The linter bans `eval` and raw HTML.
- No sign-in, no tracking, and no sums or history leave the device.
- No secrets in git.
- Dependencies are pinned, checked for known holes on every pull request, and updated weekly.
- Automatic checks on GitHub get the least access they need, and use pinned actions.
