// [bible-module] Scripture control page.
// Reuses the existing display engine: verses are pushed to outputs through the
// same lyricsLoad / lineUpdate / outputToggle channel that lyric lines use.
// Live highlight is emitted via the ControlSocket and broadcast last-write-wins.
//
// For v1 this file keeps the sub-components inline; they map 1:1 to the
// components named in the design spec (TranslationPicker, ReferenceSearch,
// BibleNavigator, ParallelVersionView, HighlightControls, PackManagerModal) and
// can be split into src/components/Bible/* later without behavior change.

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ControlSocketProvider, useControlSocket } from '../context/ControlSocketProvider';
import { useScriptureState, useDarkMode } from '../hooks/useStoreSelectors';
import useLyricsStore from '../context/LyricsStore';
import { BOOKS } from '../../shared/bible/bookData.js';
import { verseToLines } from '../../shared/bible/verseFormatting.js';

const bible = () => (typeof window !== 'undefined' ? window.electronAPI?.bible : null);
const DEFAULT_HIGHLIGHT_COLOR = '#fde047'; // amber-300

// ---------------------------------------------------------------------------
// Translation picker (select up to 3 installed translations)
// ---------------------------------------------------------------------------
function TranslationPicker({ dark, installed, selected, onChange, onManage }) {
  const toggle = (id) => {
    if (selected.includes(id)) {
      onChange(selected.filter((x) => x !== id));
    } else if (selected.length < 3) {
      onChange([...selected, id]);
    }
  };
  const card = dark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-300';
  return (
    <div className={`rounded-md border p-3 ${card}`}>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold">Translations (up to 3)</span>
        <button className="text-xs underline opacity-80 hover:opacity-100" onClick={onManage}>
          Manage packs…
        </button>
      </div>
      {installed.length === 0 ? (
        <p className="text-xs opacity-70">No translations installed. Open “Manage packs…” to download one.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {installed.map((t) => {
            const active = selected.includes(t.id);
            return (
              <button
                key={t.id}
                onClick={() => toggle(t.id)}
                className={`rounded px-2 py-1 text-xs border ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600'
                    : dark
                    ? 'border-gray-600 hover:bg-gray-700'
                    : 'border-gray-300 hover:bg-gray-100'
                }`}
                title={t.name}
              >
                {t.abbreviation || t.name || t.id}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Reference + keyword search
// ---------------------------------------------------------------------------
function ReferenceSearch({ dark, onLookup, onKeyword, disabled }) {
  const [text, setText] = useState('');
  const input = dark
    ? 'bg-gray-800 border-gray-600 text-white placeholder-gray-400'
    : 'bg-white border-gray-300';
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onLookup(text.trim());
      }}
    >
      <input
        className={`flex-1 rounded-md border px-3 py-2 text-sm ${input}`}
        placeholder="Reference (John 3:16, Rom 8:28-39) or keyword"
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={disabled}
      />
      <button
        type="submit"
        disabled={disabled || !text.trim()}
        className="rounded-md bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-50"
      >
        Go
      </button>
      <button
        type="button"
        disabled={disabled || !text.trim()}
        onClick={() => text.trim() && onKeyword(text.trim())}
        className={`rounded-md border px-3 py-2 text-sm disabled:opacity-50 ${
          dark ? 'border-gray-600' : 'border-gray-300'
        }`}
      >
        Search
      </button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Book → chapter quick navigator
// ---------------------------------------------------------------------------
function BibleNavigator({ dark, onPick, disabled }) {
  const [book, setBook] = useState(43); // John
  const selectedBook = BOOKS.find((b) => b.id === Number(book));
  const chapters = selectedBook ? selectedBook.chapters : 0;
  const select = dark ? 'bg-gray-800 border-gray-600 text-white' : 'bg-white border-gray-300';
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        className={`rounded-md border px-2 py-1 text-sm ${select}`}
        value={book}
        onChange={(e) => setBook(e.target.value)}
        disabled={disabled}
      >
        {BOOKS.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
      <select
        className={`rounded-md border px-2 py-1 text-sm ${select}`}
        disabled={disabled}
        defaultValue=""
        onChange={(e) => {
          const ch = Number(e.target.value);
          if (ch && selectedBook) onPick(`${selectedBook.name} ${ch}`);
        }}
      >
        <option value="" disabled>
          Chapter…
        </option>
        {Array.from({ length: chapters }, (_, i) => i + 1).map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Parallel verse columns with live verse cursor + drag-to-highlight
// ---------------------------------------------------------------------------
function ParallelVersionView({ dark, passage, cursor, onSelectVerse, onHighlight }) {
  if (!passage) {
    return <p className="text-sm opacity-60">Look up a passage to begin.</p>;
  }

  const handleMouseUp = (verseRef, fullText) => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const selected = sel.toString();
    if (!selected) return;
    const start = fullText.indexOf(selected);
    if (start < 0) return;
    onHighlight(verseRef, [{ start, end: start + selected.length }]);
  };

  const colWidth = passage.columns.length > 1 ? `${Math.floor(100 / passage.columns.length)}%` : '100%';

  return (
    <div className="flex flex-col gap-3 overflow-auto md:flex-row">
      {passage.columns.map((col) => (
        <div key={col.translationId} style={{ flexBasis: colWidth }} className="min-w-0 flex-1">
          <div className="mb-1 text-xs font-semibold uppercase opacity-60">{col.translationId}</div>
          <div className="space-y-1">
            {col.verses.map((v, idx) => {
              const verseRef = `${v.bookName || ''} ${v.chapter}:${v.verse}`.trim();
              const active = idx === cursor;
              return (
                <p
                  key={`${col.translationId}-${v.chapter}-${v.verse}`}
                  onClick={() => onSelectVerse(idx)}
                  onMouseUp={() => handleMouseUp(verseRef, v.text)}
                  className={`cursor-pointer rounded px-2 py-1 text-sm leading-relaxed ${
                    active
                      ? dark
                        ? 'bg-blue-900/50 ring-1 ring-blue-500'
                        : 'bg-blue-50 ring-1 ring-blue-400'
                      : dark
                      ? 'hover:bg-gray-800'
                      : 'hover:bg-gray-50'
                  }`}
                >
                  <sup className="mr-1 opacity-50">{v.verse}</sup>
                  {v.text}
                </p>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pack manager (download / remove translations)
// ---------------------------------------------------------------------------
function PackManagerModal({ dark, onClose, installed, onChanged }) {
  const [catalog, setCatalog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadCatalog = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const res = await bible()?.fetchCatalog();
      if (res?.success) setCatalog(res.catalog.translations || []);
      else setError(res?.error || 'Could not fetch catalog');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const install = async (entry) => {
    setBusy(true);
    setError('');
    try {
      const res = await bible()?.installTranslation(entry);
      if (!res?.success) setError(res?.error || 'Install failed');
      await onChanged();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    setBusy(true);
    try {
      await bible()?.removeTranslation(id);
      await onChanged();
    } finally {
      setBusy(false);
    }
  };

  const importFile = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await bible()?.sideloadTranslation();
      if (res && res.success === false && !res.cancelled) {
        setError(res.error || 'Import failed');
      }
      await onChanged();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const panel = dark ? 'bg-gray-900 text-gray-100' : 'bg-white text-gray-900';
  const installedIds = new Set(installed.map((t) => t.id));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className={`max-h-[80vh] w-[28rem] overflow-auto rounded-lg p-4 shadow-xl ${panel}`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Bible packs</h2>
          <button onClick={onClose} className="opacity-70 hover:opacity-100">✕</button>
        </div>

        {error && <p className="mb-2 text-sm text-red-500">{error}</p>}

        <h3 className="mb-1 text-xs font-semibold uppercase opacity-60">Installed</h3>
        {installed.length === 0 ? (
          <p className="mb-3 text-sm opacity-60">None yet.</p>
        ) : (
          <ul className="mb-3 space-y-1">
            {installed.map((t) => (
              <li key={t.id} className="flex items-center justify-between text-sm">
                <span>{t.name} <span className="opacity-50">({t.language || '—'})</span></span>
                <button onClick={() => remove(t.id)} className="text-xs text-red-500 hover:underline" disabled={busy}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <h3 className="mb-1 text-xs font-semibold uppercase opacity-60">Available</h3>
        {busy && !catalog && <p className="text-sm opacity-60">Loading…</p>}
        <ul className="space-y-1">
          {(catalog || []).map((entry) => (
            <li key={entry.id} className="flex items-center justify-between text-sm">
              <span>{entry.name} <span className="opacity-50">({entry.language || '—'})</span></span>
              {installedIds.has(entry.id) ? (
                <span className="text-xs opacity-50">Installed</span>
              ) : (
                <button onClick={() => install(entry)} className="text-xs text-blue-500 hover:underline" disabled={busy}>
                  Download
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-gray-500/20 pt-3">
          <button
            onClick={importFile}
            disabled={busy}
            className="w-full rounded-md border border-blue-500 px-3 py-2 text-sm text-blue-500 hover:bg-blue-500/10 disabled:opacity-50"
          >
            Import .sqlite pack…
          </button>
          <p className="mt-2 text-[11px] opacity-50">
            Load a Bible pack file you already have. Parsing SWORD / MyBible / Zefania /
            OSIS / USFM modules is planned for a later update.
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main control surface
// ---------------------------------------------------------------------------
function ScriptureControl() {
  const dark = useDarkMode();
  const { emitLyricsLoad, emitLineUpdate, emitOutputToggle, emitHighlightSet, emitHighlightClear, isConnected } =
    useControlSocket();
  const {
    scriptureTranslations,
    setScriptureTranslations,
    currentPassage,
    setCurrentPassage,
    verseCursor,
    setVerseCursor,
    advanceVerse,
    scriptureHighlight,
  } = useScriptureState();

  const [installed, setInstalled] = useState([]);
  const [showPacks, setShowPacks] = useState(false);
  const [status, setStatus] = useState('');

  const api = bible();

  const refreshInstalled = useCallback(async () => {
    if (!api) return;
    const res = await api.listTranslations();
    if (res?.success) {
      setInstalled(res.translations);
      // Default selection to the first installed translation.
      if (res.translations.length && scriptureTranslations.length === 0) {
        setScriptureTranslations([res.translations[0].id]);
      }
    }
  }, [api, scriptureTranslations.length, setScriptureTranslations]);

  useEffect(() => {
    refreshInstalled();
  }, [refreshInstalled]);

  const activeTranslations = useMemo(
    () => (scriptureTranslations.length ? scriptureTranslations : installed.slice(0, 1).map((t) => t.id)),
    [scriptureTranslations, installed],
  );

  // Look up a reference across all selected translations and build the passage.
  const lookup = useCallback(
    async (reference) => {
      if (!api || activeTranslations.length === 0) {
        setStatus('Select a translation first.');
        return;
      }
      setStatus('');
      const columns = [];
      let label = reference;
      for (const id of activeTranslations) {
        const res = await api.lookup(id, reference);
        if (res?.success) {
          label = res.label || label;
          columns.push({ translationId: id, verses: res.verses || [] });
        } else {
          columns.push({ translationId: id, verses: [] });
        }
      }
      const verseCount = columns.reduce((m, c) => Math.max(m, c.verses.length), 0);
      if (verseCount === 0) {
        setStatus(`No verses found for “${reference}”.`);
        return;
      }
      setCurrentPassage({ label, reference, columns, verseCount });
    },
    [api, activeTranslations, setCurrentPassage],
  );

  const keyword = useCallback(
    async (query) => {
      const id = activeTranslations[0];
      if (!api || !id) return;
      const res = await api.search(id, query, 50);
      if (res?.success && res.results.length) {
        const columns = [{ translationId: id, verses: res.results }];
        setCurrentPassage({ label: `Search: ${query}`, reference: query, columns, verseCount: res.results.length });
        setStatus('');
      } else {
        setStatus(`No matches for “${query}”.`);
      }
    },
    [api, activeTranslations, setCurrentPassage],
  );

  // Push the current passage to outputs as lyric lines (reuses the engine).
  const sendToOutput = useCallback(() => {
    if (!currentPassage) return;
    const primary = currentPassage.columns[0];
    const lines = primary.verses.map((v) => verseToLines(v.text, { split: false })[0] || v.text);
    useLyricsStore.getState().setLyrics(lines);
    useLyricsStore.getState().setLyricsFileName(currentPassage.label);
    useLyricsStore.getState().selectLine(verseCursor);
    useLyricsStore.getState().setIsOutputOn(true);
    emitLyricsLoad({ lyrics: lines, fileName: currentPassage.label });
    emitLineUpdate(verseCursor);
    emitOutputToggle(true);
    setStatus('Sent to output.');
  }, [currentPassage, verseCursor, emitLyricsLoad, emitLineUpdate, emitOutputToggle]);

  // Keep the live line in sync as the verse cursor moves.
  const moveVerse = useCallback(
    (delta) => {
      advanceVerse(delta);
      const next = Math.max(0, Math.min(verseCursor + delta, (currentPassage?.verseCount || 1) - 1));
      emitLineUpdate(next);
      useLyricsStore.getState().selectLine(next);
    },
    [advanceVerse, verseCursor, currentPassage, emitLineUpdate],
  );

  const highlight = useCallback(
    (verseRef, ranges) => {
      emitHighlightSet({ verseRef, ranges, color: DEFAULT_HIGHLIGHT_COLOR });
    },
    [emitHighlightSet],
  );

  if (!api) {
    return (
      <div className="p-6 text-center text-sm opacity-70">
        The Scripture module is only available in the desktop app.
      </div>
    );
  }

  const wrap = dark ? 'bg-gray-950 text-gray-100' : 'bg-gray-50 text-gray-900';
  const btn = dark ? 'border-gray-600 hover:bg-gray-800' : 'border-gray-300 hover:bg-gray-100';

  return (
    <div className={`flex h-screen flex-col gap-3 p-4 ${wrap}`}>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Scripture</h1>
        <span className={`text-xs ${isConnected ? 'text-green-500' : 'text-amber-500'}`}>
          {isConnected ? 'Connected' : 'Connecting…'}
        </span>
      </div>

      <TranslationPicker
        dark={dark}
        installed={installed}
        selected={activeTranslations}
        onChange={setScriptureTranslations}
        onManage={() => setShowPacks(true)}
      />

      <ReferenceSearch dark={dark} onLookup={lookup} onKeyword={keyword} disabled={activeTranslations.length === 0} />
      <BibleNavigator dark={dark} onPick={lookup} disabled={activeTranslations.length === 0} />

      {status && <p className="text-xs text-amber-500">{status}</p>}

      <div className={`flex flex-1 flex-col overflow-hidden rounded-md border p-3 ${dark ? 'border-gray-800' : 'border-gray-200'}`}>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-semibold">{currentPassage?.label || '—'}</span>
          <div className="flex gap-2">
            <button className={`rounded border px-2 py-1 text-xs ${btn}`} onClick={() => moveVerse(-1)} disabled={!currentPassage}>
              ◀ Prev
            </button>
            <button className={`rounded border px-2 py-1 text-xs ${btn}`} onClick={() => moveVerse(1)} disabled={!currentPassage}>
              Next ▶
            </button>
            <button
              className="rounded bg-blue-600 px-3 py-1 text-xs text-white disabled:opacity-50"
              onClick={sendToOutput}
              disabled={!currentPassage}
            >
              Send to output
            </button>
            <button className={`rounded border px-2 py-1 text-xs ${btn}`} onClick={() => emitHighlightClear()}>
              Clear highlight
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto">
          <ParallelVersionView
            dark={dark}
            passage={currentPassage}
            cursor={verseCursor}
            onSelectVerse={setVerseCursor}
            onHighlight={highlight}
          />
        </div>
        {scriptureHighlight?.verseRef && (
          <p className="mt-1 text-[11px] opacity-60">
            Highlight: {scriptureHighlight.verseRef} ({scriptureHighlight.ranges.length} span
            {scriptureHighlight.ranges.length === 1 ? '' : 's'})
          </p>
        )}
      </div>

      {showPacks && (
        <PackManagerModal
          dark={dark}
          installed={installed}
          onClose={() => setShowPacks(false)}
          onChanged={refreshInstalled}
        />
      )}
    </div>
  );
}

export default function Scripture() {
  return (
    <ControlSocketProvider>
      <ScriptureControl />
    </ControlSocketProvider>
  );
}
