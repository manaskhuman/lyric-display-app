// [bible-module] Scripture state slice for the Bible module.
// Tracks selected translations, parallel mode, the current passage + verse
// cursor, and the live highlight mirrored from the server.

export const MAX_PARALLEL_TRANSLATIONS = 3;

export const DEFAULT_SCRIPTURE_STATE = {
  scriptureTranslations: [], // translation ids, up to MAX_PARALLEL_TRANSLATIONS
  scriptureParallelMode: false,
  currentPassage: null, // { label, reference, columns: [{ translationId, verses }], verseCount }
  verseCursor: 0, // index into the passage's verse list (verse-by-verse)
  scriptureHighlight: { verseRef: null, ranges: [], color: null, setBy: null },
};

export const createScriptureSlice = (set, get) => ({
  ...DEFAULT_SCRIPTURE_STATE,

  setScriptureTranslations: (ids) =>
    set({
      scriptureTranslations: Array.isArray(ids)
        ? ids.slice(0, MAX_PARALLEL_TRANSLATIONS)
        : [],
    }),

  setScriptureParallelMode: (enabled) => set({ scriptureParallelMode: Boolean(enabled) }),

  setCurrentPassage: (passage) => set({ currentPassage: passage, verseCursor: 0 }),

  clearCurrentPassage: () => set({ currentPassage: null, verseCursor: 0 }),

  setVerseCursor: (index) => {
    const passage = get().currentPassage;
    const max = passage?.verseCount ? passage.verseCount - 1 : 0;
    const clamped = Math.max(0, Math.min(index, max));
    set({ verseCursor: clamped });
  },

  advanceVerse: (delta) => {
    const { verseCursor, currentPassage } = get();
    const max = currentPassage?.verseCount ? currentPassage.verseCount - 1 : 0;
    set({ verseCursor: Math.max(0, Math.min(verseCursor + delta, max)) });
  },

  setScriptureHighlight: (highlight) =>
    set({
      scriptureHighlight: {
        verseRef: highlight?.verseRef ?? null,
        ranges: Array.isArray(highlight?.ranges) ? highlight.ranges : [],
        color: highlight?.color ?? null,
        setBy: highlight?.setBy ?? null,
      },
    }),

  clearScriptureHighlight: () =>
    set({ scriptureHighlight: { verseRef: null, ranges: [], color: null, setBy: null } }),
});
