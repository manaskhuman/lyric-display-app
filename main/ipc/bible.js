// [bible-module] IPC surface for the Bible module. Mirrors main/ipc/lyrics.js:
// each handler returns { success, ... }. Bridges the renderer to the main-process
// data layer (bibleManager / bibleQuery / bibleCatalog).

import { ipcMain, app } from 'electron';
import path from 'node:path';
import { createBibleManager } from '../bible/bibleManager.js';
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
