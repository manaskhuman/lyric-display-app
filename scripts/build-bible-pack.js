// [bible-module] Build a translation SQLite pack in the internal schema from a
// public-domain JSON source.
//
// Usage:
//   node scripts/build-bible-pack.js [id] [url] [outPath]
//
// Defaults build the public-domain KJV from thiagobodruk/bible, whose JSON is an
// array of 66 books in canonical order:
//   [{ abbrev, name, chapters: [ [verseText, ...], ... ] }, ...]
//
// The pack is data-only SQLite, so it is portable across the system-Node and
// Electron better-sqlite3 ABIs.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { initSchema, setMeta, insertVerses } from '../main/bible/schema.js';
import { BOOKS } from '../shared/bible/bookData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TRANSLATIONS = {
  kjv: {
    name: 'King James Version',
    language: 'en',
    abbreviation: 'KJV',
    url: 'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/en_kjv.json',
  },
  web: {
    name: 'Bible in Basic English',
    language: 'en',
    abbreviation: 'BBE',
    url: 'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/en_bbe.json',
  },
};

async function main() {
  const id = (process.argv[2] || 'kjv').toLowerCase();
  const preset = TRANSLATIONS[id] || {};
  const url = process.argv[3] || preset.url;
  const outPath =
    process.argv[4] || path.join(__dirname, '..', 'packs', `${id}.sqlite`);

  if (!url) {
    console.error(`No URL for translation "${id}". Pass one explicitly.`);
    process.exit(1);
  }

  console.log(`Fetching ${id} from ${url} …`);
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`Fetch failed: ${res.status}`);
    process.exit(1);
  }
  let text = await res.text();
  // Strip a UTF-8 BOM if present.
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const books = JSON.parse(text);
  if (!Array.isArray(books) || books.length < 66) {
    console.error(`Unexpected source shape: expected >=66 books, got ${books?.length}`);
    process.exit(1);
  }

  const rows = [];
  books.forEach((book, bookIndex) => {
    const bookId = bookIndex + 1; // canonical order
    const canonical = BOOKS[bookIndex];
    const chapters = book.chapters || [];
    chapters.forEach((verses, chIndex) => {
      verses.forEach((verseText, vIndex) => {
        rows.push({
          book: bookId,
          chapter: chIndex + 1,
          verse: vIndex + 1,
          // Strip {curly} translator-supplied-word markers; keep the word.
          text: String(verseText).replace(/[{}]/g, '').replace(/\s+/g, ' ').trim(),
        });
      });
    });
    if (!canonical) console.warn(`No canonical book for index ${bookIndex}`);
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.rmSync(outPath, { force: true });

  const db = new Database(outPath);
  initSchema(db);
  setMeta(db, {
    id,
    name: preset.name || id.toUpperCase(),
    language: preset.language || 'en',
    abbreviation: preset.abbreviation || id.toUpperCase(),
    source: url,
    license: 'Public Domain',
  });
  insertVerses(db, rows);
  const count = db.prepare('SELECT COUNT(*) AS n FROM verses').get().n;
  db.close();

  console.log(`Built ${outPath}`);
  console.log(`  verses: ${count}`);
  console.log(`  size:   ${(fs.statSync(outPath).size / 1024 / 1024).toFixed(1)} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
