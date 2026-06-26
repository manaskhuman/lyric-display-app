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

## Working rule

End every session at a green, committed checkpoint. Never `/clear` with
uncommitted changes you want to keep. Do all of renderer steps 5–9 in one session
(the vite build is only green once the lazy route + page both exist).
