# Bible Module — Build Status & Resume Guide

**Read this first when resuming.** It is the cheap entry point — it points to the
detail docs so a new session doesn't re-explore the codebase.

Branch: `bible` (feature branch off `master`). All edits to existing files are
marked `// [bible-module]`.

## Docs

- Design spec: `2026-06-23-bible-module-design.md` (the what/why, v1 scope)
- Renderer plan: `2026-06-23-bible-module-renderer-plan.md` (Task #7 build order)
- This file: current status + how to resume

## Status

| # | Task | State |
|---|------|-------|
| 1 | `shared/bible/bookData.js` (+tests) | ✅ done |
| 2 | `shared/bible/referenceParser.js` (+tests) | ✅ done |
| 3 | `shared/bible/verseFormatting.js` (+tests) | ✅ done |
| 4 | `main/bible/` schema + query + manager (+tests) | ✅ done |
| 5 | `main/bible/bibleCatalog.js` (+tests) | ✅ done. **Importer deferred** |
| 6 | IPC (`main/ipc/bible.js`, preload) + server live highlight (+tests) | ✅ done |
| 7 | Renderer React UI (store slice, Scripture page, route, menu, highlight sync) | ✅ done — `npm run build` passes |

**Tests:** 49 Bible/highlight unit tests pass (`npm run test:unit`). `npm run build`
(vite) compiles cleanly. The full suite's only failure is `auth-permissions.test.js`
(needs `jsonwebtoken` from the separate `server/` package — pre-existing, unrelated
to the Bible work).

### Task #7 — what shipped vs. what's still open

Shipped (control side, fully building):
- Scripture control page at `/scripture` (Tools ▸ Scripture): translation picker
  (up to 3), reference + keyword search, book→chapter navigator, parallel verse
  columns *in the control view*, verse-by-verse cursor, drag-to-highlight (emits),
  pack manager (download/remove).
- Store slice + selectors, ControlSocket `emitHighlightSet/Clear`, renderer
  receives `highlightUpdate` into the store.
- "Send to output" pushes verses through the existing lyric pipeline
  (`lyricsLoad`/`lineUpdate`/`outputToggle`) — scripture displays on outputs now.

Still open on the OUTPUT side (deferred — needs edits to `src/pages/OutputPage.jsx`,
the 669-line render path, done carefully so lyric display isn't disturbed):
- **Parallel columns on the projected output** (output currently shows the primary
  translation as single-column lyric lines; control view already shows columns).
- **`<mark>` highlight span on the projected output** (highlight state syncs to all
  clients and shows in the control view, but the output page doesn't yet paint the
  highlighted span — so "live highlight while preaching" is wired end-to-end except
  the final visual render on the output screen).

## Resume in a fresh session — say:

> Continue the Bible module: implement Task #7 from the renderer plan doc.
> Backend is done on the `bible` branch.

## Environment notes (NOT committed — re-do per machine)

- `npm install` (root) — restores deps incl. `better-sqlite3` (native).
- `npm --prefix server install` — needed for `auth-permissions.test.js` to pass.

## Deferred (after #7, for end-to-end use)

- File **importer** (`bibleImporter.js`): SWORD / MyBible / Zefania / OSIS / USFM.
- Build + publish public-domain SQLite packs (WEB/KJV/ASV/Hindi) and
  `catalog.json` to the fork's GitHub Releases (spec §5, §12) so download/install
  works live.

## Session 2 — dogfooding CONFIRMED (2026-06-26)

The app runs on the author's Windows laptop and **scripture displays on screen**
end-to-end (lookup → push → output). Verified live.

Added this session (Option A — use locally without published packs):
- `scripts/build-bible-pack.js` — builds a translation `.sqlite` from a
  public-domain JSON source. KJV built to `packs/` (gitignored): **31,100 verses,
  13.6 MB**. (`node scripts/build-bible-pack.js kjv` | `bbe` for a 2nd to test parallel.)
- `bible:translations:sideload` IPC + `bible.sideloadTranslation` (preload) +
  "Import .sqlite pack…" button in the pack manager. Lets you install a local pack
  with no catalog/hosting.

How it runs: `npm run electron-dev`. Backend on :4000, app opens, Tools ▸ Scripture,
Manage packs ▸ Import .sqlite pack ▸ pick `packs/kjv.sqlite`, select KJV, search/push.

### better-sqlite3 ABI dance (IMPORTANT)
`better-sqlite3` is a native module built for ONE runtime at a time:
- **To run the app:** `npx electron-rebuild --only better-sqlite3 -f` (Electron ABI).
  *(Done this session — the app currently works.)*
- **To run `npm run test:unit` or `scripts/build-bible-pack.js`:** `npm rebuild
  better-sqlite3` (system-Node ABI), then flip back to Electron before launching.
This is standard Electron friction, not a code bug. Option B (published packs)
removes the need to build packs locally.

### NEXT SESSION: author has corrections + fixes to apply
The author reviewed the live app and has a list of corrections/fixes (TBD — they
will share at the start of the next session). Start there before new features.
Likely-adjacent open items, in priority order:
1. Apply the author's corrections/fixes (collect the list first).
2. Output-side rendering in `src/pages/OutputPage.jsx`: paint the `<mark>`
   highlight span and parallel columns on the projected output (currently
   control-view only; single-column on output).
3. Option B: build WEB/KJV/ASV/Hindi packs + `catalog.json` (checksums) → fork
   GitHub Releases, so in-app Download works for everyone before showing Peter.
4. File importer (`bibleImporter.js`): SWORD / MyBible / Zefania / OSIS / USFM.

## Working rule

End every session at a green, committed checkpoint. Never `/clear` with
uncommitted changes you want to keep. Do all of renderer steps 5–9 in one session
(the vite build is only green once the lazy route + page both exist).
