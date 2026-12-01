# Riftbound Coach side panel — prototype demo

This folder holds the side panel UI for the planned Chrome extension, and a demo page that shows it
working beside a fictional game table. The demo exists so that someone can review the intended user
flow from a URL without installing anything.

**Live demo:** https://lmoore0621.github.io/riftbound-coach-demo/

**It is a prototype.** It is not a working extension, it has not been built against a real game page,
and it has not been reviewed or approved by Riot Games.

## What the demo contains

- **No real card data.** The 8 cards, 3 decks, 2 battlefields, the rules the checks use and the
  strategy notes are invented. They live in `src/app/demo/fixtures.ts`.
- **No AI provider.** The example advice is hand-written. `SampleAdviceProvider` picks a line using
  arithmetic on the visible position. It makes no request.
- **No network access.** The page's Content-Security-Policy sets `connect-src 'none'`, so after the
  page, one script and one stylesheet have loaded it cannot contact any host. A test asserts the
  whole flow never calls `fetch`.
- **No storage, no accounts, no analytics.** `robots.txt` and a `noindex` tag ask search engines not
  to index it.

It states on the page that on-demand advice is intended for both solo practice and live multiplayer.

## What is real and reusable

| Path | What it is |
|---|---|
| `src/app/core/contracts.ts` | The data contracts: unknown as a value, provenance, corrections kept beside detected values, no field for hidden zones |
| `src/app/core/revision.ts` | Canonical revision (`r1:` + SHA-256) of the state advice depends on |
| `src/app/core/coach-store.ts` | Panel state and behaviour: read only on request, sticky staleness, out-of-order protection |
| `src/app/core/ports.ts` | The two seams: `GameStateSource` and `AdviceProvider` |
| `src/app/sidepanel/` | The side panel components. They depend only on `CoachStore` |
| `src/app/demo/` | Demo-only: fictional data, the fixture source, the sample provider, the sample table |
| `src/app/app.ts` | Demo-only: the page that frames the table and the panel |

`src/app/app.config.ts` is where the demo wires in the fixture source and the sample provider. The
extension build will provide a real page adapter and the server-side provider there instead; the
`sidepanel/` and `core/` code does not change.

## Commands

Run from this folder. Requires Node 24 and pnpm.

```powershell
pnpm install
```

```powershell
pnpm test -- --watch=false
```

```powershell
pnpm build
```

The build writes a static site to `dist/extension/browser/` (an `index.html`, one script, one
stylesheet, `robots.txt`). To look at exactly what would be hosted:

```powershell
python -m http.server 4310 --bind 127.0.0.1 --directory dist/extension/browser
```

Then open http://localhost:4310. `pnpm start` also works for development, but the page's
Content-Security-Policy blocks the dev server's live-reload connection, so refresh by hand.

## Hosting

The build uses a relative base path, so the folder works from any static host and from a sub-path
(for example a project page).

The demo is served by GitHub Pages from the `gh-pages` branch of
[lmoore0621/riftbound-coach-demo](https://github.com/lmoore0621/riftbound-coach-demo), which holds
the contents of `dist/extension/browser/` plus an empty `.nojekyll` file. The page is not rebuilt
automatically: to update it, build, replace the files on that branch, commit and push.

Riftbound Coach is an unofficial, fan-made prototype. It is not endorsed or sponsored by Riot Games.
Riftbound and Riot Games are trademarks or registered trademarks of Riot Games, Inc.

## Pinned versions

Angular 22.3, TypeScript 6.0 (Angular 22 does not support TypeScript 7), Tailwind CSS 4, Vitest 5.
