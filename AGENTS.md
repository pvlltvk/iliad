# Iliad companion

Static Vite + TypeScript site: hash routing, EN/RU/EL UI, 44 characters, Cytoscape graph, Leaflet map, "read up to Book N" spoiler filter. See README.md.

## Commands

- npm only (`package-lock.json`); Node >= 24. `npm ci`, `npm run dev`, `npm run build`, `npm run preview`.
- Gate before calling work done: `npm run check` (typecheck, validate, test, build, check:size, check:fonts, e2e). Run the narrowest script while iterating and say what you did not run.
- E2E needs `npx playwright install chromium` (or `PW_CHROMIUM_PATH`); it builds and previews on port 4173.
- Never run `npm run deploy` without `--dry-run` unless the user asks; it rsyncs with `--delete`. `--plan` previews changes against the host; a real sync requires the `.iliad-deploy-root` sentinel in the target directory.

## Code conventions

- TypeScript is strict plus `noUncheckedIndexedAccess`, `noUnusedLocals/Parameters`, `erasableSyntaxOnly` (no enums or parameter properties), `verbatimModuleSyntax` (use `import type`).
- Relative imports carry the `.ts` suffix.
- No UI framework. Build DOM with `h(tag, attrs, ...children)` from `src/dom.ts`; the `testid` attr becomes `data-testid`.
- `data-testid` values are a contract with `e2e/`. Do not rename them without updating the specs in the same change.
- UI strings go in all of `src/i18n/{en,ru,el}.json` with the same keys and placeholders; English is the fallback.
- Initial JS, including the data chunk loaded at startup, must stay within the 250 KB gzip budget; Leaflet and Cytoscape load per view.
- No new runtime dependencies without asking.

## Content rules (`data/`)

- `book: 0` = background, no `ref`. `book: 1-24` needs a Greek `book.line[-line]` ref whose book equals `book`. Verify refs against the Perseus Greek, not memory.
- A text item must never reveal anything from a later book than its tag; split it instead. A character not yet introduced is hidden entirely.
- Prose may only name a character whose first book is ≤ max(item book, owner's first book). Book-0 background is where this leaks most (e.g. Andromache in Hector's background, Paris in Helen's).
- Ids are `^[a-z0-9-]+$`; URLs are `https://` (plain `http://` only for tile sources). Profiles: 1–3 epithets, ≥2 role paragraphs with the first at book 0, 4–8 moments, 1–2 quotes; 35–45 places.
- Localized fields are `{ en, ru, el }` (plus `grc` for names, epithets and quotes), NFC-normalized. Quotes are copied verbatim from Perseus, Gnedich, Butler 1898 and Polylas.
- Images and sources need licence and attribution; add them to `data/sources.json` and, for assets, `data/meta.json`.
- `meta.reviewed.el` stays `false` until a native speaker has reviewed the Modern Greek.
- Run `npm run validate` after any `data/` edit.

## Guardrails

- Never edit e2e expectations, spoiler tests or the validator to make the app pass; fix the app or the data. Change a test only when the requirement changed, and say so.
- Do not weaken `tsconfig`, the size budget or the font check to get green.
- Do not add comments that restate code; no secrets or personal details in files or commits.
