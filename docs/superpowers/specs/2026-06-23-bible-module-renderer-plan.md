# Bible Module — Renderer (src/) Implementation Plan

**Status:** Pending (backend complete). This is the remaining Task #7 from the
[Bible Module Design Spec](./2026-06-23-bible-module-design.md).

The shared layer, main-process data layer, IPC bridge, and server-side live
highlight are **done and unit-tested** (49 tests). All exposed to the renderer
via `window.electronAPI.bible.*` (see `preload.js`) and the Socket.IO
`highlightSet` / `highlightClear` / `highlightUpdate` events (see
`server/realtime/handlers/highlightHandlers.js`).

This document is the precise integration map for wiring the React UI. Every edit
to an existing file must be marked `// [bible-module]`.

## Build order & exact insertion points

1. **Store slice** — `src/context/lyricsStore/scriptureSlice.js` (new)
   - Export `createScriptureSlice(set, get)` mirroring `autoplaySlice.js`.
   - State: `scriptureTranslations` (up to 3 ids), `scriptureParallelMode` (bool),
     `currentPassage` (parsed ref + verses per translation), `verseCursor`
     (index into the passage for verse-by-verse), `scriptureHighlight`
     (`{ verseRef, ranges, color, setBy }`, mirrors server shape),
     `installedTranslations`.
   - Actions: `setScriptureTranslations`, `toggleParallelMode`,
     `setCurrentPassage`, `setVerseCursor` (next/prev verse), `setScriptureHighlight`,
     `clearScriptureHighlight`, `setInstalledTranslations`.

2. **Combine into root store** — `src/context/LyricsStore.js` (~line 151)
   - Add `...createScriptureSlice(set, get),` to the `create(persist(...))` body.
   - Consider `partialize` to persist `scriptureTranslations` + `scriptureParallelMode`
     (NOT the live highlight or current passage).

3. **Selectors** — `src/hooks/useStoreSelectors.js`
   - Add `useScriptureState()` returning the scripture state + actions (shallow eq),
     following the `useLyricsState()` pattern (lines 8–35).

4. **Socket events (highlight sync)** — `src/hooks/useSocketEvents.js` (after ~line 299)
   - In `setupApplicationEventHandlers`: add
     `socket.on('highlightUpdate', (payload) => useLyricsStore.getState().setScriptureHighlight(payload))`.
   - In `applySnapshot` (currentState): also read `state.highlight` and apply it
     (the server now includes `highlight` in `buildCurrentState`).
   - Emit from the control side: `socket.emit('highlightSet', { verseRef, ranges, color })`
     and `socket.emit('highlightClear')`.

5. **Scripture page** — `src/pages/Scripture.jsx` (new)
   - The scripture control view (or a mode inside ControlPanel). Hosts the
     components below. Mirror `OutputPage.jsx` for socket/store wiring.

6. **Routing** — `src/App.jsx`
   - `const Scripture = React.lazy(() => import('./pages/Scripture'));` (~line 19)
   - `<Route path="/scripture" element={<Scripture />} />` (~line 84)

7. **Components** — `src/components/Bible/` (all new; Tailwind, functional, hooks):
   - `BibleNavigator.jsx` — book → chapter → verse picker. Source the canon from
     `window.electronAPI.bible.listBooks()` (or import `shared/bible/bookData.js`).
   - `ReferenceSearch.jsx` — mirror `src/components/SearchBar.jsx`; on submit call
     `window.electronAPI.bible.lookup(translationId, text)`.
   - `TranslationPicker.jsx` — select up to 3 via `bible.listTranslations()`.
   - `ParallelVersionView.jsx` — 1–3 columns advancing by verse together; aligns by
     `(book, chapter, verse)`, nearest-verse fallback for versification gaps.
   - `PackManagerModal.jsx` — `bible.fetchCatalog()` → list → `bible.installTranslation(entry)`;
     `bible.removeTranslation(id)`. (Import UI is deferred — importer not built yet.)
   - `HighlightControls.jsx` — desktop drag-select (char ranges) / mobile word-tap
     (snap to word boundaries); both emit `highlightSet`.

8. **Output rendering (content-type switch)** — `src/pages/OutputPage.jsx`
   `renderContent()` (~line 567)
   - Before the existing `processedText.includes('\n')` branch, add: if the current
     content is scripture, render via a new `ScriptureRenderer` — parallel columns
     (stack vertically on narrow/stage screens) + `<mark>` spans for
     `scriptureHighlight.ranges` (char offsets into the verse text).
   - Apply the same to `Stage.jsx` if it renders independently.

9. **Menu** — `src/components/WindowChrome/TopMenuBar.jsx`
   - Bump `TOP_MENU_CONFIG.tools.count` (6 → 7); add a "Scripture" `MenuItem` at
     index 6 (after "Operator Action Log", ~line 687).
   - Add `handleOpenScripture` to `src/hooks/WindowChrome/useMenuHandlers.js`
     (navigate to `/scripture` or open the panel).

## Verification (no unit tests for React here)

- `npm run build` (vite) must compile cleanly — do all of steps 5–9 together so the
  lazy route resolves.
- Manual: launch app (`npm run electron-dev`), open Scripture, install the WEB pack
  (once a `catalog.json` + pack are published — see spec §12), push a verse, confirm
  it appears on Output1/Stage, drag-highlight a phrase and confirm it syncs.

## Notes / deferred

- **Importer** (`main/bible/bibleImporter.js`, 5 formats) is deferred per decision —
  `PackManagerModal` should only expose download-pack install for now, with the
  "Import file…" affordance stubbed/disabled.
- **Distribution**: building + publishing the WEB/KJV/ASV/Hindi SQLite packs and the
  `catalog.json` manifest to GitHub Releases is required before install works
  end-to-end (spec §5, §12).
