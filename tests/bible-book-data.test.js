import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOOKS,
  BOOK_COUNT,
  getBook,
  getChapterCount,
} from '../shared/bible/bookData.js';

test('BOOKS contains the 66-book Protestant canon in order with contiguous ids', () => {
  assert.equal(BOOKS.length, 66);
  assert.equal(BOOK_COUNT, 66);
  BOOKS.forEach((book, index) => {
    assert.equal(book.id, index + 1, `book at index ${index} should have id ${index + 1}`);
    assert.ok(book.name, 'book has an English name');
    assert.ok(book.osis, 'book has an OSIS id');
    assert.ok(Number.isInteger(book.chapters) && book.chapters > 0, 'book has chapter count');
    assert.ok(book.testament === 'OT' || book.testament === 'NT', 'book has a testament');
  });
});

test('canon boundaries and testament split are correct', () => {
  assert.equal(BOOKS[0].name, 'Genesis');
  assert.equal(BOOKS[0].osis, 'Gen');
  assert.equal(BOOKS[65].name, 'Revelation');
  assert.equal(BOOKS[65].osis, 'Rev');
  assert.equal(BOOKS.filter((b) => b.testament === 'OT').length, 39);
  assert.equal(BOOKS.filter((b) => b.testament === 'NT').length, 27);
});

test('chapter counts match the canonical totals for spot-checked books', () => {
  assert.equal(getChapterCount(1), 50); // Genesis
  assert.equal(getChapterCount(19), 150); // Psalms
  assert.equal(getChapterCount('John'), 21);
  assert.equal(getChapterCount('Revelation'), 22);
  assert.equal(getChapterCount('Obadiah'), 1);
  assert.equal(getChapterCount('Jude'), 1);
});

test('getBook resolves by id, English name, abbreviation, and OSIS (case/space insensitive)', () => {
  const john = getBook('John');
  assert.equal(john.id, 43);
  assert.equal(getBook(43).name, 'John');
  assert.equal(getBook('john').id, 43);
  assert.equal(getBook('JHN').id, 43);
  assert.equal(getBook('Jn').id, 43);

  // numbered books with varied spacing/abbreviation
  assert.equal(getBook('1 Corinthians').id, 46);
  assert.equal(getBook('1Cor').id, 46);
  assert.equal(getBook('1 cor').id, 46);
  assert.equal(getBook('I Corinthians').id, 46);

  assert.equal(getBook('Ps').id, 19);
  assert.equal(getBook('Psalm').id, 19);
  assert.equal(getBook('Song of Solomon').id, 22);
  assert.equal(getBook('Song of Songs').id, 22);
});

test('getBook resolves Hindi (Devanagari) book names', () => {
  assert.equal(getBook('उत्पत्ति').id, 1); // Genesis
  assert.equal(getBook('यूहन्ना').id, 43); // John
  assert.equal(getBook('भजन संहिता').id, 19); // Psalms
  assert.equal(getBook('प्रकाशितवाक्य').id, 66); // Revelation
});

test('getBook returns null for unknown input', () => {
  assert.equal(getBook('Nephi'), null);
  assert.equal(getBook(0), null);
  assert.equal(getBook(67), null);
  assert.equal(getBook(''), null);
  assert.equal(getBook(null), null);
});
