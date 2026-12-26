# Architecture

The map of tootee: what each piece is and what it may do. Rewritten as the code changes, never
appended to.

## The pieces

- **`index.html`** is the empty page the browser opens.
- **`src/main.ts`** puts the app on that page. It does nothing else.
- **`src/App.svelte`** is what people see. For now it shows only the name.
- **`src/app-info.ts`** holds facts more than one place needs, such as the name.

## How it moves

Vite turns `src/` into plain files in `dist/`. The browser loads those, and everything after that
happens on the person's device. There is no server of ours.

## Where data lives

Nothing is stored yet. The history will live in the browser, on the person's device.

## Where the rules are

- No running typed input as code, and no raw HTML: `eslint.config.js`.
- Checks on every change: `.github/workflows/ci.yml`.
- Why these tools: `docs/adr/0001-the-stack.md`.
