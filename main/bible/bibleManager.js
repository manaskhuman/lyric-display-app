// [bible-module] Install / list / remove translations and cache DB connections.
//
// The manager is parameterized by a data directory so it is testable without
// Electron. The IPC layer constructs the singleton with
// app.getPath('userData')/bibles. better-sqlite3 is injectable for tests.

import fs from 'node:fs';
import path from 'node:path';
import DefaultDatabase from 'better-sqlite3';
import { getMeta } from './schema.js';

const REGISTRY_FILE = 'registry.json';
const REGISTRY_VERSION = 1;

/**
 * @param {object} options
 * @param {string} options.dataDir  directory holding registry.json + *.sqlite files
 * @param {Function} [options.sqlite]  better-sqlite3 constructor (for tests)
 */
export function createBibleManager({ dataDir, sqlite = DefaultDatabase } = {}) {
  if (!dataDir) throw new Error('createBibleManager requires a dataDir');
  fs.mkdirSync(dataDir, { recursive: true });

  const registryPath = path.join(dataDir, REGISTRY_FILE);
  const connections = new Map(); // id -> open Database

  function readRegistry() {
    try {
      const raw = fs.readFileSync(registryPath, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed.translations) ? parsed : { version: REGISTRY_VERSION, translations: [] };
    } catch {
      return { version: REGISTRY_VERSION, translations: [] };
    }
  }

  function writeRegistry(registry) {
    const tmp = `${registryPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(registry, null, 2));
    fs.renameSync(tmp, registryPath);
  }

  function listInstalled() {
    return readRegistry().translations;
  }

  function isInstalled(id) {
    return listInstalled().some((t) => t.id === id);
  }

  function findEntry(id) {
    return listInstalled().find((t) => t.id === id) || null;
  }

  /**
   * Add or replace a translation in the registry.
   * @param {object} meta { id, name, language, abbreviation, file, version? }
   */
  function registerTranslation(meta) {
    if (!meta || !meta.id || !meta.file) {
      throw new Error('registerTranslation requires { id, file }');
    }
    const registry = readRegistry();
    const entry = {
      id: meta.id,
      name: meta.name || meta.id,
      language: meta.language || null,
      abbreviation: meta.abbreviation || null,
      version: meta.version || null,
      file: meta.file,
      installedAt: new Date().toISOString(),
    };
    registry.translations = registry.translations.filter((t) => t.id !== meta.id);
    registry.translations.push(entry);
    writeRegistry(registry);
    return entry;
  }

  /** Open (and cache) a read-only connection to a translation's DB. */
  function openTranslation(id) {
    if (connections.has(id)) return connections.get(id);

    const entry = findEntry(id);
    if (!entry) throw new Error(`Translation not installed: ${id}`);

    const db = new sqlite(entry.file, { readonly: true, fileMustExist: true });
    connections.set(id, db);
    return db;
  }

  /** Read a translation's meta table as a plain object. */
  function getTranslationMeta(id) {
    return getMeta(openTranslation(id));
  }

  /** Close + delete a translation's DB file and drop it from the registry. */
  function removeTranslation(id) {
    const entry = findEntry(id);

    const cached = connections.get(id);
    if (cached) {
      cached.close();
      connections.delete(id);
    }

    if (entry && entry.file) {
      try {
        fs.rmSync(entry.file, { force: true });
      } catch {
        /* file may already be gone — registry removal is what matters */
      }
    }

    const registry = readRegistry();
    registry.translations = registry.translations.filter((t) => t.id !== id);
    writeRegistry(registry);
  }

  /** Close all cached connections (call on app shutdown). */
  function close() {
    for (const db of connections.values()) {
      try {
        db.close();
      } catch {
        /* ignore */
      }
    }
    connections.clear();
  }

  return {
    dataDir,
    listInstalled,
    isInstalled,
    registerTranslation,
    openTranslation,
    getTranslationMeta,
    removeTranslation,
    close,
  };
}
