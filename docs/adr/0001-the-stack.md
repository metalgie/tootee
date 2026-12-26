# 1. tootee is a Svelte web page that installs and works offline

**Date:** 2026-12-27. **Status:** accepted.

## Context

tootee must run everywhere, on Windows first, work without internet, and look spectacular while
staying quick. It has no accounts and no server. GitHub hosts it for free.

## Decision

A static web page built with Svelte, TypeScript and Vite, installable from the browser and hosted
on GitHub Pages. The owner chose Svelte over React: animation tools are built in and pages are
usually smaller, at the cost of fewer people knowing it. npm is the package manager because it
comes with Node, so contributors install nothing extra. Vitest runs the tests.

## Consequences

- One version of the code serves every device, with no app store and no server to pay for.
- History lives in the browser, so clearing the browser's data clears it too.
- TypeScript stays on version 6 until typescript-eslint supports 7. Dependabot is told to skip
  that upgrade; revisit when it does.
