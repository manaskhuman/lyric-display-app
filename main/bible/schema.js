// [bible-module] Internal SQLite schema for a single translation database.
// One translation = one .sqlite file. This module is the authority on the
// schema and on the write helpers the importer/catalog use to populate it.

export const SCHEMA_VERSION = 1;

/**
 * Create the schema on an open better-sqlite3 Database (idempotent).
 *
 * Tables:
 *   meta(key, value)                 translation metadata (id, name, language, ...)
 *   verses(book, chapter, verse, text)   the text, unique on (book, chapter, verse)
 *   verses_fts                       standalone FTS5 index for keyword search
 *
 * A standalone (not external-content) FTS5 table is used so import is a simple
 * dual insert with no triggers — robust for the write-once import workflow.
 */
export function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key   TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS verses (
      book    INTEGER NOT NULL,
      chapter INTEGER NOT NULL,
      verse   INTEGER NOT NULL,
      text    TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_verses_bcv
      ON verses (book, chapter, verse);

    CREATE VIRTUAL TABLE IF NOT EXISTS verses_fts USING fts5 (
      text,
      book    UNINDEXED,
      chapter UNINDEXED,
      verse   UNINDEXED,
      tokenize = 'unicode61'
    );
  `);
  db.pragma(`user_version = ${SCHEMA_VERSION}`);
}

/**
 * Upsert translation metadata. `meta` is a plain object of string-ish values.
 */
export function setMeta(db, meta) {
  const stmt = db.prepare(
    'INSERT INTO meta (key, value) VALUES (?, ?) ' +
      'ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  );
  const tx = db.transaction((entries) => {
    for (const [key, value] of entries) {
      stmt.run(String(key), value == null ? null : String(value));
    }
  });
  tx(Object.entries(meta));
}

/** Read all metadata as a plain object. */
export function getMeta(db) {
  const rows = db.prepare('SELECT key, value FROM meta').all();
  const out = {};
  for (const { key, value } of rows) out[key] = value;
  return out;
}

/**
 * Insert verse rows ({ book, chapter, verse, text }) into both the verses table
 * and the FTS index, in a single transaction. Duplicate (book,chapter,verse)
 * rows replace the existing text (last-write-wins on import).
 */
export function insertVerses(db, rows) {
  const insertVerse = db.prepare(
    'INSERT INTO verses (book, chapter, verse, text) VALUES (@book, @chapter, @verse, @text) ' +
      'ON CONFLICT(book, chapter, verse) DO UPDATE SET text = excluded.text',
  );
  const insertFts = db.prepare(
    'INSERT INTO verses_fts (text, book, chapter, verse) VALUES (@text, @book, @chapter, @verse)',
  );
  const tx = db.transaction((items) => {
    for (const row of items) {
      const record = {
        book: row.book,
        chapter: row.chapter,
        verse: row.verse,
        text: row.text,
      };
      insertVerse.run(record);
      insertFts.run(record);
    }
  });
  tx(rows);
  return rows.length;
}
