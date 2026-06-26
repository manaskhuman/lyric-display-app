import assert from 'node:assert/strict';
import test from 'node:test';
import { parseReference } from '../shared/bible/referenceParser.js';

test('parses a single verse reference', () => {
  assert.deepEqual(parseReference('John 3:16'), {
    book: 43,
    bookName: 'John',
    startChapter: 3,
    startVerse: 16,
    endChapter: 3,
    endVerse: 16,
    raw: 'John 3:16',
  });
});

test('parses a same-chapter verse range (spec example Rom 8:28-39)', () => {
  const ref = parseReference('Rom 8:28-39');
  assert.equal(ref.book, 45);
  assert.equal(ref.bookName, 'Romans');
  assert.equal(ref.startChapter, 8);
  assert.equal(ref.startVerse, 28);
  assert.equal(ref.endChapter, 8);
  assert.equal(ref.endVerse, 39);
});

test('parses a cross-chapter verse range', () => {
  const ref = parseReference('Matthew 5:1-7:29');
  assert.equal(ref.book, 40);
  assert.equal(ref.startChapter, 5);
  assert.equal(ref.startVerse, 1);
  assert.equal(ref.endChapter, 7);
  assert.equal(ref.endVerse, 29);
});

test('parses a whole-chapter reference (verse null = whole chapter)', () => {
  const ref = parseReference('Psalm 23');
  assert.equal(ref.book, 19);
  assert.equal(ref.startChapter, 23);
  assert.equal(ref.startVerse, null);
  assert.equal(ref.endChapter, 23);
  assert.equal(ref.endVerse, null);
});

test('parses a chapter range (whole chapters)', () => {
  const ref = parseReference('Genesis 1-2');
  assert.equal(ref.book, 1);
  assert.equal(ref.startChapter, 1);
  assert.equal(ref.startVerse, null);
  assert.equal(ref.endChapter, 2);
  assert.equal(ref.endVerse, null);
});

test('treats a bare number in a single-chapter book as a verse', () => {
  // "Jude 3" means Jude 1:3, not chapter 3 (Jude has one chapter).
  const ref = parseReference('Jude 3');
  assert.equal(ref.book, 65);
  assert.equal(ref.startChapter, 1);
  assert.equal(ref.startVerse, 3);
  assert.equal(ref.endChapter, 1);
  assert.equal(ref.endVerse, 3);
});

test('handles a verse range in a single-chapter book', () => {
  const ref = parseReference('Obadiah 3-5');
  assert.equal(ref.book, 31);
  assert.equal(ref.startChapter, 1);
  assert.equal(ref.startVerse, 3);
  assert.equal(ref.endVerse, 5);
});

test('resolves abbreviations and numbered-book spellings', () => {
  assert.equal(parseReference('1 Cor 13:4-7').book, 46);
  assert.equal(parseReference('1Cor 13:4').book, 46);
  assert.equal(parseReference('I Corinthians 13').book, 46);
  assert.equal(parseReference('Jn 1:1').book, 43);
});

test('parses Hindi book names', () => {
  const ref = parseReference('यूहन्ना 3:16');
  assert.equal(ref.book, 43);
  assert.equal(ref.startVerse, 16);
});

test('tolerates an en-dash and extra whitespace', () => {
  const ref = parseReference('  Romans  8 : 28 – 39 ');
  assert.equal(ref.book, 45);
  assert.equal(ref.startVerse, 28);
  assert.equal(ref.endVerse, 39);
});

test('returns null for unparseable input', () => {
  assert.equal(parseReference('not a reference'), null);
  assert.equal(parseReference('Nephi 3:16'), null);
  assert.equal(parseReference(''), null);
  assert.equal(parseReference(null), null);
});
