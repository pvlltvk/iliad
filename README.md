# Iliad companion

An interactive reader's companion to the Iliad: 20 character profiles, a relationship graph and a map of about 44 places. A "read up to Book N" setting hides everything revealed after that book, so first-time readers are not spoiled. The interface is available in English, Russian and Modern Greek; Ancient Greek names and quotes are shown in every language.

Stack: Vite 8, TypeScript (strict), no UI framework, hash routing (`#/<lang>/characters`, `/graph`, `/map`, `/about`), Cytoscape.js (graph), Leaflet (map), self-hosted fonts (EB Garamond, Gentium Book Plus). Tests: Vitest and Playwright (with axe-core). The output is plain static files.

## Requirements

- Node.js 24 or newer (`engines` in `package.json`). `.ts` scripts run directly with `node`.
- npm only. `package-lock.json` is the lockfile; do not use pnpm or yarn.
- `rsync` for deploys.

## Run locally

```sh
npm ci
npm run dev        # Vite dev server
npm run build      # production build into dist/
npm run preview    # serve dist/ at http://localhost:4173
```

## Checks

| Script | What it does |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit` over `src`, `scripts`, `e2e` and the configs |
| `npm run validate` | Content validator over `data/` (see below). `-- --partial` skips completeness and cross-reference checks; `--data <dir>` and `--public <dir>` override the folders |
| `npm test` | Vitest unit tests (`src/**/*.test.ts`, `scripts/**/*.test.ts`) |
| `npm run check:size` | Needs a build. Fails if the gzipped initial JS exceeds 250 KB (`--budget <KB>`) |
| `npm run check:fonts` | Needs a build. Fails if a character used in `data/` or `src/i18n/` is missing from the bundled EB Garamond or Gentium Book Plus |
| `npm run e2e` | Playwright end-to-end tests (Chromium). Builds and previews the site itself on port 4173 |
| `npm run check` | The full gate: typecheck, validate, test, build, check:size, check:fonts, e2e |

Install the browser once with `npx playwright install chromium`. To use an existing Chromium instead, set `PW_CHROMIUM_PATH=/path/to/chromium`.

## Editing content

Layout:

```
data/characters/<id>.json   one file per character; the file name must equal "id"
data/relations.json         edges of the graph
data/places.json            map places
data/sources.json           every source credited on the Credits page
data/meta.json              reviewed flags and the credited assets (fonts, tiles, geo, libraries)
public/images/characters/   portraits, referenced as "images/characters/<id>.webp"
public/tiles/cawm/          self-hosted map tiles; public/geo/ holds the land outline
```

The schema is `src/data/types.ts`; the rules are enforced by `src/data/validate.ts`. Run `npm run validate` after every edit.

**Spoiler rule.** Every item carries a `book`:

- `book: 0` is background known before the poem's action. It must not have a `ref`.
- `book: 1`-`24` means the item is established in that book. It needs a Greek `ref` of the form `book.line` or `book.line-line` (for example `"16.818-822"`), and the book part must equal `book`.
- A text item must not reveal anything from a later book than its own tag. If a paragraph needs later facts, split it into two items with different books.
- Quotes must come from the poem (book 1-24).
- A character who has not appeared yet (`firstBook` greater than the reader's book) is hidden entirely; the site shows only a name card with "appears in Book K".

**Languages.** Localized fields are `{ en, ru, el }`, all non-empty; `ru` must contain Cyrillic and `el` Greek letters. Names and epithets also carry `grc` (Ancient Greek, polytonic). All strings must be NFC-normalized (the validator checks this). Russian follows Gnedich's name forms.

**Quotes** carry four texts for the same lines. Copy them verbatim:

- `grc`: Perseus, Monro & Allen (CC BY-SA 4.0)
- `ru`: Gnedich, ru.wikisource (public domain)
- `en`: Samuel Butler 1898, Project Gutenberg #2199 (public domain)
- `el`: Polylas, el.wikisource (public domain)

**Images.** Each character has an `image` with `file` (relative to `public/`, and the file must exist), `title` (`{ en, ru, el }`), `sourceId`, `credit`, `license` and `sourceUrl`. Use public-domain or CC0 artwork where possible; CC BY is allowed with attribution (the Nestor photo is CC BY 2.5). `sourceId` must exist in `data/sources.json`.

**Adding a source.** Append to `data/sources.json`: `{ id, kind, title, author, license, url }`, with `kind` one of `text`, `data`, `image`, `tiles`, `font`, `geo`, `library` and a kebab-case `id`. Assets such as fonts and libraries are also listed in `data/meta.json` under `assets`; every asset kind (`font`, `tiles`, `geo`, `library`) must be credited at least once.

**Greek review flag.** `data/meta.json` has `reviewed: { en, ru, el }`. While `el` is `false`, the Modern Greek text is shown with a badge saying it still awaits review by a native speaker, and the About page says so too. Set it to `true` once a native speaker has reviewed it.

`npm run validate` also enforces: exactly 20 characters (8 Achaean, 6 Trojan, 6 god), unique ids, relation endpoints and place-character links pointing to real characters, place coordinates inside the Aegean area, and valid source references.

## Interface strings

UI text lives in `src/i18n/en.json`, `ru.json` and `el.json`. English is the fallback: a missing key renders the English text. A unit test requires the three files to have identical keys and placeholders, so add every key to all three.

## Deploy

The site is static, so any static file server works.

```sh
npm run build
DEPLOY_TARGET=user@host:/srv/iliad npm run deploy -- --dry-run   # prints the rsync command, offline, sends nothing
DEPLOY_TARGET=user@host:/srv/iliad npm run deploy -- --plan      # rsync -n --itemize-changes: read-only preview against the server
DEPLOY_TARGET=user@host:/srv/iliad npm run deploy
```

`npm run deploy` runs `rsync -avz --delete --chmod=D755,F644 --no-owner --no-group --exclude=.vite/` from `dist/` to the target, so files on the server that are not in `dist/` are removed. Because of `--delete`, the script guards the destination:

- `DEPLOY_TARGET` must be `user@host:/path`. User is `[A-Za-z0-9._][A-Za-z0-9._-]*`, host is `[A-Za-z0-9][A-Za-z0-9.-]*` (nothing may start with `-`).
- The remote path is normalized and must have at least two segments (`/srv/iliad`, not `/` or `/srv`), no `.` or `..` segment, and each segment may only contain `[A-Za-z0-9._-]`.
- A real deploy first runs `ssh user@host test -f <path>/.iliad-deploy-root` and stops if the file is missing. The sentinel is protected from `--delete`. Create it once per server:

  ```sh
  ssh user@host "mkdir -p /srv/iliad && touch /srv/iliad/.iliad-deploy-root"
  ```

- `--dist <dir>` changes the source folder (it must not start with `-`).

Invalid input exits with code 2 and a message, as does a missing `dist/index.html`. `--dry-run` and `--plan` skip the sentinel check; `--plan` still connects to the server.

`deploy/Caddyfile.example` is a Caddy site block: it serves `/srv/iliad` with zstd/gzip, no rewrites (routing is in the URL hash), immutable one-year caching for `/assets/*`, 30-day caching for `/images/*`, `/tiles/*` and `/geo/*`, `no-cache` for the entry page, dotfiles (including `.iliad-deploy-root`) are never served, and security headers: a strict Content-Security-Policy (same origin only; inline styles allowed for Cytoscape), HSTS, Permissions-Policy and Cross-Origin-Opener-Policy. Change the host and root, then `caddy reload`.

## Credits and licences

The Credits page (`#/<lang>/about`) lists every source and every image credit; the data is in `data/sources.json` and `data/meta.json`. In short: the Greek text is from Perseus (CC BY-SA 4.0); the Russian, English and Modern Greek translations are public domain; Pleiades (CC BY 3.0), the CAWM/AWMC ancient-world tiles (CC BY 4.0) and the Nestor photo (CC BY 2.5) require attribution; Natural Earth is public domain; the fonts are SIL OFL 1.1; Leaflet is BSD-2-Clause and Cytoscape.js is MIT. Character portraits are credited individually.
