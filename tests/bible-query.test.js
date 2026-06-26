import assert from 'node:assert/strict';
import test from 'node:test';
import Database from 'better-sqlite3';
import { initSchema, insertVerses } from '../main/bible/schema.js';
import {
  getVerse,
  getChapter,
  expandReference,
  searchKeyword,
} from '../main/bible/bibleQuery.js';
import { parseReference } from '../shared/bible/referenceParser.js';

// Build an in-memory translation DB seeded with a few known passages.
function seedDb() {
  const db = new Database(':memory:');
  initSchema(db);
  insertVerses(db, [
    // Genesis 1:1-3
    { book: 1, chapter: 1, verse: 1, text: 'In the beginning God created the heaven and the earth.' },
    { book: 1, chapter: 1, verse: 2, text: 'And the earth was without form, and void.' },
    { book: 1, chapter: 1, verse: 3, text: 'And God said, Let there be light: and there was light.' },
    // Genesis 2:1
    { book: 1, chapter: 2, verse: 1, text: 'Thus the heavens and the earth were finished.' },
    // John 3:16-18
    { book: 43, chapter: 3, verse: 16, text: 'For God so loved the world, that he gave his only begotten Son.' },
    { book: 43, chapter: 3, verse: 17, text: 'For God sent not his Son to condemn the world.' },
    { book: 43, chapter: 3, verse: 18, text: 'He that believeth on him is not condemned.' },
  ]);
  return db;
}

test('getVerse returns the matching row or null', () => {
  const db = seedDb();
  assert.equal(getVerse(db, 43, 3, 16).text.startsWith('For God so loved'), true);
  assert.equal(getVerse(db, 43, 3, 99), null);
  db.close();
});

test('getChapter returns all verses in a chapter, ordered', () => {
  const db = seedDb();
  const verses = getChapter(db, 1, 1);
  assert.equal(verses.length, 3);
  assert.deepEqual(verses.map((v) => v.verse), [1, 2, 3]);
  db.close();
});

test('expandReference resolves a single verse', () => {
  const db = seedDb();
  const rows = expandReference(db, parseReference('John 3:16'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].verse, 16);
  db.close();
});

test('expandReference resolves a same-chapter range', () => {
  const db = seedDb();
  const rows = expandReference(db, parseReference('John 3:16-18'));
  assert.deepEqual(rows.map((v) => v.verse), [16, 17, 18]);
  db.close();
});

test('expandReference resolves a whole chapter', () => {
  const db = seedDb();
  const rows = expandReference(db, parseReference('Genesis 1'));
  assert.deepEqual(rows.map((v) => v.verse), [1, 2, 3]);
  db.close();
});

test('expandReference resolves a cross-chapter range', () => {
  const db = seedDb();
  const rows = expandReference(db, parseReference('Genesis 1:2-2:1'));
  assert.deepEqual(
    rows.map((v) => `${v.chapter}:${v.verse}`),
    ['1:2', '1:3', '2:1'],
  );
  db.close();
});

test('searchKeyword finds verses via the FTS index', () => {
  const db = seedDb();
  const hits = searchKeyword(db, 'loved');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].book, 43);
  assert.equal(hits[0].verse, 16);

  // Multiple matches for a common word; respects the limit.
  const god = searchKeyword(db, 'God', { limit: 2 });
  assert.ok(god.length <= 2);
  for (const hit of god) {
    assert.ok(/god/i.test(hit.text));
  }
  db.close();
});

test('searchKeyword returns [] for empty or no-match queries', () => {
  const db = seedDb();
  assert.deepEqual(searchKeyword(db, ''), []);
  assert.deepEqual(searchKeyword(db, 'zzzznotaword'), []);
  db.close();
});
