import assert from 'node:assert/strict';
import test from 'node:test';
import {
  verseToLines,
  formatReference,
  formatVerse,
} from '../shared/bible/verseFormatting.js';

test('verseToLines returns a short verse as a single faithful line', () => {
  const lines = verseToLines('Jesus wept.');
  assert.deepEqual(lines, ['Jesus wept.']);
});

test('verseToLines wraps a long verse without altering case or words', () => {
  const text =
    'In the beginning God created the heaven and the earth, and the earth ' +
    'was without form, and void; and darkness was upon the face of the deep.';
  const lines = verseToLines(text, { maxLength: 50 });
  assert.ok(lines.length > 1, 'long verse is split into multiple lines');
  // No segment exceeds the limit by more than one word.
  for (const line of lines) {
    assert.ok(line.length <= 60, `line within tolerance: "${line}"`);
  }
  // Content is preserved exactly when rejoined.
  assert.equal(lines.join(' '), text);
  // Case preserved: the word "and" stays lowercase mid-verse.
  assert.ok(lines.some((l) => l.startsWith('and ') || l.includes(' and ')));
});

test('verseToLines can be disabled to keep the verse as one line', () => {
  const text = 'a '.repeat(100).trim();
  assert.deepEqual(verseToLines(text, { split: false }), [text]);
});

test('formatReference renders single verses, ranges, and whole chapters', () => {
  const single = { book: 43, bookName: 'John', startChapter: 3, startVerse: 16, endChapter: 3, endVerse: 16 };
  assert.equal(formatReference(single), 'John 3:16');

  const sameChapterRange = { book: 45, bookName: 'Romans', startChapter: 8, startVerse: 28, endChapter: 8, endVerse: 39 };
  assert.equal(formatReference(sameChapterRange), 'Romans 8:28-39');

  const crossChapter = { book: 40, bookName: 'Matthew', startChapter: 5, startVerse: 1, endChapter: 7, endVerse: 29 };
  assert.equal(formatReference(crossChapter), 'Matthew 5:1-7:29');

  const wholeChapter = { book: 19, bookName: 'Psalms', startChapter: 23, startVerse: null, endChapter: 23, endVerse: null };
  assert.equal(formatReference(wholeChapter), 'Psalms 23');

  const chapterRange = { book: 1, bookName: 'Genesis', startChapter: 1, startVerse: null, endChapter: 2, endVerse: null };
  assert.equal(formatReference(chapterRange), 'Genesis 1-2');
});

test('formatVerse produces a reference label and display lines', () => {
  const result = formatVerse({ book: 43, chapter: 3, verse: 16, text: 'For God so loved the world' });
  assert.equal(result.reference, 'John 3:16');
  assert.equal(result.verse, 16);
  assert.deepEqual(result.lines, ['For God so loved the world']);
});

test('formatVerse can prefix the verse number', () => {
  const result = formatVerse(
    { book: 1, chapter: 1, verse: 1, text: 'In the beginning' },
    { includeNumber: true },
  );
  assert.equal(result.lines[0], '1 In the beginning');
});
