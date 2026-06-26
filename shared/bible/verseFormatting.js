// [bible-module] Turn verses into display lines for the existing output engine.
// Reuses the line-wrapping concept from shared/lyricsParsing (target-length word
// wrap) but preserves scripture text exactly — no capitalization or punctuation
// rewriting, which would corrupt the quoted text.

import { getBook } from './bookData.js';

const DEFAULT_MAX_LENGTH = 80;

/**
 * Wrap a verse's text into displayable lines on word boundaries.
 *
 * @param {string} text          the verse text
 * @param {object} [options]
 * @param {number} [options.maxLength=80]  soft line-length target
 * @param {boolean} [options.split=true]   set false to keep the verse as one line
 * @returns {string[]}
 */
export function verseToLines(text, options = {}) {
  const { maxLength = DEFAULT_MAX_LENGTH, split = true } = options;
  const normalized = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  if (!split) return [normalized];

  const words = normalized.split(' ');
  const lines = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxLength) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  return lines;
}

/**
 * Render a parsed reference (the shape from referenceParser) as a human label,
 * e.g. "John 3:16", "Romans 8:28-39", "Matthew 5:1-7:29", "Psalms 23".
 */
export function formatReference(ref) {
  if (!ref) return '';
  const { bookName, startChapter, startVerse, endChapter, endVerse } = ref;

  // Whole chapter(s): no verse numbers.
  if (startVerse == null && endVerse == null) {
    return endChapter !== startChapter
      ? `${bookName} ${startChapter}-${endChapter}`
      : `${bookName} ${startChapter}`;
  }

  const start = `${startChapter}:${startVerse}`;

  // Single verse.
  if (endChapter === startChapter && endVerse === startVerse) {
    return `${bookName} ${start}`;
  }

  // Cross-chapter verse range.
  if (endChapter !== startChapter) {
    return `${bookName} ${start}-${endChapter}:${endVerse}`;
  }

  // Same-chapter verse range.
  return `${bookName} ${start}-${endVerse}`;
}

/**
 * Format a single verse row ({ book, chapter, verse, text }) into a display
 * block: a reference label plus wrapped lines.
 *
 * @param {object} verse
 * @param {object} [options]
 * @param {boolean} [options.includeNumber=false]  prefix the verse number on line 1
 * @param {number} [options.maxLength]
 * @param {boolean} [options.split]
 */
export function formatVerse(verse, options = {}) {
  const { includeNumber = false, maxLength, split } = options;
  const book = getBook(verse.book);
  const bookName = book ? book.name : String(verse.book);
  const reference = `${bookName} ${verse.chapter}:${verse.verse}`;

  let text = verse.text;
  if (includeNumber) {
    text = `${verse.verse} ${String(text == null ? '' : text).trim()}`;
  }
  const lines = verseToLines(text, { maxLength, split });

  return { reference, verse: verse.verse, lines };
}
