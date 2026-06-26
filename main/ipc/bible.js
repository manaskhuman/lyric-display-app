// [bible-module] IPC surface for the Bible module. Mirrors main/ipc/lyrics.js:
// each handler returns { success, ... }. Bridges the renderer to the main-process
// data layer (bibleManager / bibleQuery / bibleCatalog).

import { ipcMain, app, dialog } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import Database from 'better-sqlite3';
import { createBibleManager } from '../bible/bibleManager.js';
import { getMeta } from '../bible/schema.js';
import { getVerse, getChapter, expandReference, searchKeyword } from '../bible/bibleQuery.js';
import { fetchCatalog, downloadPack } from '../bible/bibleCatalog.js';
import { parseReference } from '../../shared/bible/referenceParser.js';
import { formatReference } from '../../shared/bible/verseFormatting.js';
import { BOOKS } from '../../shared/bible/bookData.js';

let manager = null;
function getManager() {
  if (!manager) {
    const dataDir = path.join(app.getPath('userData'), 'bibles');
    manager = createBibleManager({ dataDir });
  }
  return manager;
}

/** Close cached DB connections on shutdown. */
export function closeBibleManager() {
  if (manager) {
    manager.close();
    manager = null;
  }
}

export function registerBibleHandlers() {
  // --- Canon / static data ---
  ipcMain.handle('bible:books', async () => {
    return { success: true, books: BOOKS };
  });

  // --- Installed translations ---
  ipcMain.handle('bible:translations:list', async () => {
    try {
      return { success: true, translations: getManager().listInstalled() };
    } catch (error) {
      console.error('Failed to list translations:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('bible:translations:remove', async (_event, { id } = {}) => {
    try {
      if (!id) throw new Error('id is required');
      getManager().removeTranslation(id);
      return { success: true };
    } catch (error) {
      console.error('Failed to remove translation:', error);
      return { success: false, error: error.message };
    }
  });

  // --- Catalog / install (download packs) ---
  ipcMain.handle('bible:catalog:fetch', async (_event, { url } = {}) => {
    try {
      const catalog = await fetchCatalog(url);
      return { success: true, catalog };
    } catch (error) {
      console.error('Failed to fetch catalog:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('bible:translations:install', async (_event, { entry } = {}) => {
    try {
      if (!entry || !entry.id || !entry.url) throw new Error('entry { id, url } is required');
      const mgr = getManager();
      const dest = path.join(mgr.dataDir, `${entry.id}.sqlite`);
      await downloadPack(entry, dest);
      const registered = mgr.registerTranslation({ ...entry, file: dest });
      return { success: true, translation: registered };
    } catch (error) {
      console.error('Failed to install translation:', error);
      return { success: false, error: error.message };
    }
  });

  // Import a translation from a local .sqlite pack already in the internal
  // schema (no parsing). Opens a file picker, validates, copies, registers.
  ipcMain.handle('bible:translations:sideload', async () => {
    try {
      const picked = await dialog.showOpenDialog({
        title: 'Import Bible pack',
        filters: [{ name: 'Bible pack', extensions: ['sqlite', 'sqlite3', 'db'] }],
        properties: ['openFile'],
      });
      if (picked.canceled || !picked.filePaths?.length) {
        return { success: false, cancelled: true };
      }
      const src = picked.filePaths[0];

      // Read meta from the picked pack and verify it has verses.
      const probe = new Database(src, { readonly: true, fileMustExist: true });
      let meta;
      let verseCount = 0;
      try {
        meta = getMeta(probe);
        verseCount = probe.prepare('SELECT COUNT(*) AS n FROM verses').get().n;
      } finally {
        probe.close();
      }
      if (!verseCount) throw new Error('That file has no verses (not a Bible pack).');

      const id = String(meta.id || path.basename(src).replace(/\.[^.]+$/, '')).toLowerCase();
      if (!id) throw new Error('Pack is missing an id.');

      const mgr = getManager();
      const dest = path.join(mgr.dataDir, `${id}.sqlite`);
      fs.copyFileSync(src, dest);
      const registered = mgr.registerTranslation({
        id,
        name: meta.name || id,
        language: meta.language || null,
        abbreviation: meta.abbreviation || null,
        file: dest,
      });
      return { success: true, translation: registered };
    } catch (error) {
      console.error('Sideload failed:', error);
      return { success: false, error: error.message };
    }
  });

  // --- Reads ---
  ipcMain.handle('bible:lookup', async (_event, { translationId, reference } = {}) => {
    try {
      if (!translationId) throw new Error('translationId is required');
      const ref = parseReference(reference);
      if (!ref) return { success: false, error: `Could not parse reference: ${reference}` };
      const db = getManager().openTranslation(translationId);
      const verses = expandReference(db, ref);
      return { success: true, reference: ref, label: formatReference(ref), verses };
    } catch (error) {
      console.error('Bible lookup failed:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('bible:chapter', async (_event, { translationId, book, chapter } = {}) => {
    try {
      if (!translationId) throw new Error('translationId is required');
      const db = getManager().openTranslation(translationId);
      return { success: true, verses: getChapter(db, book, chapter) };
    } catch (error) {
      console.error('Bible chapter read failed:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('bible:verse', async (_event, { translationId, book, chapter, verse } = {}) => {
    try {
      if (!translationId) throw new Error('translationId is required');
      const db = getManager().openTranslation(translationId);
      return { success: true, verse: getVerse(db, book, chapter, verse) };
    } catch (error) {
      console.error('Bible verse read failed:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('bible:search', async (_event, { translationId, query, limit } = {}) => {
    try {
      if (!translationId) throw new Error('translationId is required');
      const db = getManager().openTranslation(translationId);
      return { success: true, results: searchKeyword(db, query, { limit }) };
    } catch (error) {
      console.error('Bible search failed:', error);
      return { success: false, error: error.message };
    }
  });
}
