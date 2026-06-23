# Bible Module for LyricDisplay — Design Spec

**Date:** 2026-06-23
**Status:** Approved (design phase)
**Author:** manaskhuman (with Claude)
**Target version:** v1 of the Bible feature, on top of LyricDisplay 6.5.3

## 1. Goal

Add full Bible-presentation capability to the existing LyricDisplay app, turning it
into a combined worship-lyrics + scripture presentation tool for live church use.
The Bible feature must reuse LyricDisplay's existing display engine, real-time
sync, output styling, stage display, and mobile controllers rather than
re-implementing them.

This is for real production use at the author's church, while remaining clean
enough to (a) offer upstream to the original author (Peter Alakembi) and
(b) keep syncing upstream updates into the author's fork indefinitely.

## 2. Strategic decisions (settled)

- **Extend, don't rebuild.** Build a Bible *module* inside the existing app
  (Approach A: Bible as a first-class content type beside Lyrics). A verse is a
  line, so scripture flows through the existing `content -> lines -> outputs`
  pipeline.
- **License:** the project is GPL-3.0-or-later; the Bible module inherits that.
  All shipped Bible texts are public-domain or user-supplied.
- **Trademark:** "LyricDisplay" is trademarked. If the fork is ever shipped as an
  independent product (rather than merged upstream), it must be renamed. No
  rename is required for personal/church use of the fork.
- **Upstream relationship:** propose the feature to Peter; contribute via PR if he
  is interested. Either way, keep the fork in sync with upstream.

## 3. Repository & branch strategy

The fork already has an automated `sync.yml` GitHub Action that auto-merges
upstream (`PeterAlaks/lyric-display-app`) into `master`. As of cloning, the fork
has **no custom code** — only the sync machinery.

- `master` — clean mirror of upstream. Never receives feature code. `sync.yml`
  keeps it current with Peter's repo.
- `bible` — production branch = `master` + the Bible module. Built and run at
  church. After each upstream sync, merge `master -> bible`.
- Remotes: `origin` = `manaskhuman/lyric-display-app`, `upstream` =
  `PeterAlaks/lyric-display-app`.

**Conflict minimization:** the feature is almost entirely *new files*. Every
unavoidable edit to an existing file is marked with a `// [bible-module]`
comment so the rare merge conflict is obvious and small (2-3 lines).

## 4. v1 scope

In scope:

1. **Verse navigation + display** — book -> chapter -> verse picker, push to
   outputs/stage via the existing engine.
2. **Reference + keyword search** — type a reference (`John 3:16`,
   `Rom 8:28-39`) or keyword; jump to it. Mirrors the existing lyric search bar.
3. **Passage ranges + verse-by-verse** — display a range and advance one verse at
   a time, or show the passage with the current verse emphasized.
4. **Compare versions (parallel)** — up to **3 translations side-by-side**,
   advancing verse-by-verse together. Translations may be **different languages**
   (e.g. English + Hindi).
5. **Live highlight while preaching** — select a word/sentence on a displayed
   verse and highlight it live on outputs, in real time. Drivable by **both** the
   desktop operator and the pastor on a paired mobile controller; synced.

Out of scope for v1 (designed so they slot in later): cross-references,
commentaries, Strong's numbers, reading plans, mixing songs+scripture in a single
setlist, per-verse themes.

## 5. Bible texts: sourcing & formats

- **Public-domain download packs** (shipped by us): English **KJV**, **World
  English Bible (WEB)**, **ASV**, and **Hindi** (best available public-domain /
  freely-redistributable Hindi version). Prebuilt as SQLite, attached to **GitHub
  Releases of the fork**, listed in a `catalog.json` manifest. App fetches the
  manifest and downloads on demand. No new server infrastructure.
- **User-imported files** (for copyrighted versions like NIV/ESV/NLT and anything
  else): the user imports a file they legally possess. Supported import formats in
  v1:
  - **CrossWire SWORD** modules
  - **MyBible / MySword** `.SQLite3` modules
  - **Zefania / OSIS / USFM** XML
  An importer normalizes each into the internal SQLite schema.
- **Explicitly excluded:** BibleShow's proprietary module format (fragile,
  undocumented, unnecessary — open formats already cover the needed Bibles).

Copyright responsibility for imported files rests with the user; the app hosts no
copyrighted text.

## 6. Data model & storage

- Each translation = one **SQLite database** (`better-sqlite3`, already a
  dependency), stored in the app's user-data directory.
- Schema (per translation DB):
  - `meta(key, value)` — translation id, name, language, abbreviation, source,
    license, versification.
  - `verses(book INTEGER, chapter INTEGER, verse INTEGER, text TEXT)` with a
    unique index on `(book, chapter, verse)`.
  - Full-text index (FTS5) over `verses.text` for keyword search.
- An installed-translations registry (small JSON or a top-level SQLite) tracks
  which packs are installed, their versions, and file paths.
- **Versification note:** different translations can have slightly different
  verse numbering. v1 keeps each translation self-contained and aligns parallel
  view by `(book, chapter, verse)`; mismatches fall back to nearest verse and are
  logged. Full versification mapping is a later iteration.

## 7. New code (all isolated modules)

### Main process — `main/bible/`
- `bibleManager.js` — install / list / remove translations; open and cache DB
  connections.
- `bibleCatalog.js` — fetch `catalog.json`, download packs (reuse the existing
  `fetchWithTimeout` pattern from `main/lyricsProviders/`).
- `bibleImporter.js` — detect format and parse SWORD / MyBible / Zefania / OSIS /
  USFM into the internal SQLite schema. One sub-parser per format.
- `bibleQuery.js` — reference lookup, range expansion, FTS keyword search.
- IPC surface: **`main/ipc/bible.js`**, registered in `main/ipc/index.js`.

### Shared — `shared/bible/`
- `referenceParser.js` — parse human references (`John 3:16`, `Rom 8:28-39`),
  including book-name aliases/abbreviations (English + Hindi book names).
- `verseFormatting.js` — verse -> display line(s), reusing existing line-splitting
  concepts from `shared/lyricsParsing/`.
- `bookData.js` — canonical book list, ordering, chapter counts, name maps.

### Backend — `server/`
Minimal. Outputs already receive content through the existing realtime output
state push; the control panel reads verses locally via main-process IPC and
pushes lines through the existing Socket.IO channel. The only backend change is
the **highlight** field:
- extend `server/realtime/state.js` with a highlight field on output state, and
- add a handler (new `server/realtime/handlers/highlightHandlers.js`, registered
  in `server/events.js`).

### Renderer — `src/`
- `src/pages/Scripture.jsx` — scripture control view (or a mode within the
  control panel).
- `src/components/Bible/` —
  - `BibleNavigator.jsx` (book -> chapter -> verse)
  - `ReferenceSearch.jsx`
  - `TranslationPicker.jsx` (select up to 3)
  - `ParallelVersionView.jsx`
  - `PackManagerModal.jsx` (download packs / import files)
  - `HighlightControls.jsx`
- `src/context/lyricsStore/scriptureSlice.js` — current passage, selected
  translations, parallel mode, verse cursor, highlight state.

## 8. Reusing the display engine

Scripture content flows through the existing output pages (`Output1`, `Output2`,
`Stage`, custom), Socket.IO sync, typography/color/shadow styling, and mobile
controllers. The control panel pushes verse lines exactly as it pushes lyric
lines today.

**New capability:** a **parallel/columns layout mode** on the output pages —
render 1-3 translation columns; columns stack vertically on narrow / stage
screens. Verse-by-verse advance moves all columns together by verse reference.

## 9. Live highlight (operator + pastor, synced)

- Highlight is a field on the **shared output state**:
  `{ verseRef, ranges: [{ start, end }], color, setBy }` where `start`/`end` are
  character offsets within the verse text.
- **Selection UX:**
  - Desktop (operator): free drag-select of any text range.
  - Mobile (pastor): tap whole words (snaps to word boundaries).
  Both produce the same `ranges` shape.
- **Sync:** writing highlight state broadcasts to all outputs, which render the
  matching span(s) as a styled `<mark>`. **Last-write-wins.** Every change is
  recorded in the existing **action log** (who highlighted what), reusing
  `server/realtime/actionLog.js`.
- Highlight clears when the displayed verse/passage changes, or via an explicit
  "clear highlight" action.

## 10. Integration points (the only existing-file edits)

Each marked `// [bible-module]`:

- `main/ipc/index.js` — register Bible IPC.
- `preload.js` — expose Bible IPC channels to the renderer.
- Menu (`src/components/WindowChrome/TopMenuBar.jsx` and/or `main/menuBridge.js`)
  — add Scripture menu entries.
- Router / mode switch in `src/App.jsx` — add the Scripture route/mode.
- Output pages (`src/pages/Output*.jsx`, `Stage.jsx`) — content-type switch to
  render scripture (incl. parallel columns + highlight spans).
- `server/realtime/state.js` + `server/events.js` — highlight field + handler.

## 11. Testing

Follow the existing `tests/` pattern (`node --test tests/*.test.js`):

- `reference-parser.test.js` — references, ranges, abbreviations, Hindi book
  names.
- `bible-importer.test.js` — SWORD / MyBible / Zefania / OSIS / USFM sample
  fixtures import into the correct schema.
- `bible-query.test.js` — lookup, range expansion, FTS keyword search.
- `scripture-highlight.test.js` — highlight state shape, last-write-wins, action
  log entries.
- `bible-pack-manager.test.js` — install / list / remove registry behavior.

Ship a small public-domain pack (WEB) as a test fixture. Reuse the existing
`canary` pattern if any live network source is involved.

## 12. Distribution

- Public-domain packs prebuilt as SQLite and attached to **GitHub Releases** of
  the fork; `catalog.json` manifest lists id, name, language, version, size, URL,
  and checksum.
- App fetches the manifest and downloads packs on demand into user-data.
- Builds/tests prioritize **Windows and macOS** (the church's machines), using
  the existing `electron-builder` cross-platform pipeline.

## 13. Risks & mitigations

- **Upstream merge conflicts** — mitigated by additive-files design + marked
  integration points + `bible` vs `master` branch split.
- **Versification differences across translations** — v1 aligns by
  `(book, chapter, verse)` with nearest-verse fallback; full mapping deferred.
- **Import format variability** (especially SWORD module compression/encoding) —
  start with the most common module variants; fixtures cover real samples; clear
  error reporting when a module variant is unsupported.
- **Hindi public-domain availability** — confirm a specific freely-redistributable
  Hindi version during implementation; fall back to import-only if no shippable
  pack exists.
