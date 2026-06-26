import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { initSchema, setMeta, insertVerses } from '../main/bible/schema.js';
import { createBibleManager } from '../main/bible/bibleManager.js';

// Each test gets a throwaway data directory.
function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bible-mgr-'));
}

// Write a minimal, valid translation DB file into the manager's data dir and
// return the metadata used to register it.
function buildTranslationFile(dir, id) {
  const file = path.join(dir, `${id}.sqlite`);
  const db = new Database(file);
  initSchema(db);
  setMeta(db, { id, name: id.toUpperCase(), language: 'en', abbreviation: id.toUpperCase() });
  insertVerses(db, [
    { book: 43, chapter: 3, verse: 16, text: 'For God so loved the world.' },
  ]);
  db.close();
  return { id, name: id.toUpperCase(), language: 'en', abbreviation: id.toUpperCase(), file };
}

test('a fresh manager reports no installed translations', () => {
  const dir = makeTempDir();
  const mgr = createBibleManager({ dataDir: dir });
  assert.deepEqual(mgr.listInstalled(), []);
  assert.equal(mgr.isInstalled('web'), false);
});

test('registering a translation persists it to the registry', () => {
  const dir = makeTempDir();
  const mgr = createBibleManager({ dataDir: dir });
  const meta = buildTranslationFile(dir, 'web');

  mgr.registerTranslation(meta);
  assert.equal(mgr.isInstalled('web'), true);
  const installed = mgr.listInstalled();
  assert.equal(installed.length, 1);
  assert.equal(installed[0].id, 'web');
  assert.equal(installed[0].name, 'WEB');

  // A second manager over the same dir sees the persisted registry.
  const mgr2 = createBibleManager({ dataDir: dir });
  assert.equal(mgr2.isInstalled('web'), true);
});

test('openTranslation returns a working, cached connection', () => {
  const dir = makeTempDir();
  const mgr = createBibleManager({ dataDir: dir });
  mgr.registerTranslation(buildTranslationFile(dir, 'web'));

  const db1 = mgr.openTranslation('web');
  const row = db1.prepare('SELECT text FROM verses WHERE book=43 AND chapter=3 AND verse=16').get();
  assert.equal(row.text, 'For God so loved the world.');

  // Cached: same connection object on a second open.
  const db2 = mgr.openTranslation('web');
  assert.equal(db1, db2);

  mgr.close();
});

test('removeTranslation deletes the file and the registry entry', () => {
  const dir = makeTempDir();
  const mgr = createBibleManager({ dataDir: dir });
  const meta = buildTranslationFile(dir, 'web');
  mgr.registerTranslation(meta);
  assert.equal(fs.existsSync(meta.file), true);

  mgr.removeTranslation('web');
  assert.equal(mgr.isInstalled('web'), false);
  assert.deepEqual(mgr.listInstalled(), []);
  assert.equal(fs.existsSync(meta.file), false);
});

test('opening an unknown translation throws', () => {
  const dir = makeTempDir();
  const mgr = createBibleManager({ dataDir: dir });
  assert.throws(() => mgr.openTranslation('missing'), /not installed|unknown/i);
});
