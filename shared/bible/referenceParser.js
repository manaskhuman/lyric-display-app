// [bible-module] Parse human-typed scripture references into a normalized shape.
// Pure (no I/O); shared by the renderer search bar and the main-process query layer.

import { getBook } from './bookData.js';

/**
 * Parsed reference shape (verse === null means "whole chapter"):
 *   {
 *     book,          numeric book id (1-66)
 *     bookName,      canonical English name
 *     startChapter,  integer >= 1
 *     startVerse,    integer >= 1, or null for whole-chapter start
 *     endChapter,    integer >= startChapter
 *     endVerse,      integer >= 1, or null for "to end of endChapter"
 *     raw,           the original input string
 *   }
 *
 * Returns null when the input cannot be resolved to a known book + chapter/verse.
 */
export function parseReference(input) {
  if (input == null) return null;
  const raw = String(input);

  // Normalize: unify dashes, drop spaces around ':' and '-', collapse whitespace.
  const cleaned = raw
    .replace(/[‒–—−]/g, '-') // figure/en/em dash, minus -> hyphen
    .replace(/\s*:\s*/g, ':')
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  // Split a leading book portion from a trailing numeric reference.
  // Lazy book match forces the trailing group to absorb the digits, so
  // numbered books ("1 John 3:16") split as book="1 John", ref="3:16".
  const match = cleaned.match(/^(.+?) (\d+(?::\d+)?(?:-\d+(?::\d+)?)?)$/);
  if (!match) return null;

  const book = getBook(match[1]);
  if (!book) return null;

  const ref = parseRefPart(match[2], book.chapters === 1);
  if (!ref) return null;

  return {
    book: book.id,
    bookName: book.name,
    startChapter: ref.startChapter,
    startVerse: ref.startVerse,
    endChapter: ref.endChapter,
    endVerse: ref.endVerse,
    raw,
  };
}

// Parse the numeric portion ("3:16", "8:28-39", "5:1-7:29", "23", "3-5").
// `singleChapter` flips the meaning of a bare number to a verse in chapter 1.
function parseRefPart(refText, singleChapter) {
  const [startPart, endPart] = refText.split('-');

  const start = parsePoint(startPart, singleChapter);
  if (!start) return null;

  let endChapter;
  let endVerse;

  if (endPart === undefined) {
    endChapter = start.chapter;
    endVerse = start.verse;
  } else if (endPart.includes(':')) {
    const [c, v] = endPart.split(':').map(Number);
    if (!c || !v) return null;
    endChapter = c;
    endVerse = v;
  } else {
    const n = Number(endPart);
    if (!n) return null;
    if (start.verse === null) {
      // Whole-chapter start -> the end number is a chapter (e.g. Genesis 1-2).
      endChapter = n;
      endVerse = null;
    } else {
      // Verse start -> the end number is a verse in the same chapter.
      endChapter = start.chapter;
      endVerse = n;
    }
  }

  return {
    startChapter: start.chapter,
    startVerse: start.verse,
    endChapter,
    endVerse,
  };
}

// Parse one "chapter" or "chapter:verse" point.
function parsePoint(part, singleChapter) {
  if (part.includes(':')) {
    const [c, v] = part.split(':').map(Number);
    if (!c || !v) return null;
    return { chapter: c, verse: v };
  }
  const n = Number(part);
  if (!n) return null;
  if (singleChapter) {
    // Bare number in a one-chapter book is a verse: "Jude 3" => 1:3.
    return { chapter: 1, verse: n };
  }
  return { chapter: n, verse: null };
}
