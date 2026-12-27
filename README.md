# tootee

A free, beautiful calculator for anyone who needs to do math. It opens from a link and works
without internet. See [docs/SPEC.md](docs/SPEC.md) for the full intent.

**Status:** being built. There is no public version yet.

## Install it

tootee can be installed like an app. It then has its own window and icon, and opens without internet.
There is no public address yet. Until there is one, this works with a copy you run yourself: do
`npm run build` and `npm run preview`, and open the address that the second one prints.

**On Windows, in Edge or Chrome**

1. Open tootee.
2. Click **Install** above the watch, or the install button at the right end of the address bar.
3. The browser asks if you are sure. Say yes. tootee is now in the Start menu.

**On other devices** this should work too, but nobody has tried it on a real one yet. On Android, use the
menu of Chrome. On an iPhone, use Share in Safari, then Add to Home Screen.

**A new version** arrives by itself when there is internet. It waits until you close every tootee window,
and is there the next time you open it. Your history stays.

**Remove it** in Windows under Settings, Apps, Installed apps, or in the menu with the three dots at the top
of the tootee window. Your history belongs to the browser and not to the installed app, so it stays, unless
you also tell the browser to delete the data.

## Run it

You need [Node.js](https://nodejs.org) 24.20 or a later 24 version.

```sh
npm ci
npm run dev
```

Then open the address it prints.

## Develop

See [CONTRIBUTING.md](CONTRIBUTING.md) for how a change is made, and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the map of the code. Work is tracked in GitHub
Issues and the project board; there is no other list.

## Secrets

tootee needs none. If that changes, `.env.example` lists the names and `.env`, which git ignores,
holds the values.

## Licence

[MIT](LICENSE)
