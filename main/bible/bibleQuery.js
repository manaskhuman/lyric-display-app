// [bible-module] Read + search queries over a single translation's SQLite DB.
// Every function takes an open better-sqlite3 Database as its first argument, so
// the module is pure with respect to connection management (bibleManager owns
// that) and is trivially testable against an in-memory DB.

// Verses are ordered/ranged by a composite key chapter*1000 + verse. No chapter
// has more than ~176 verses (Psalm 119), so 1000 is a safe multiplier.
const KEY_MULTIPLIER = 1000;
const DEFAULT_SEARCH_LIMIT = 100;

function compositeKey(chapter, verse) {
  return chapter * KEY_MULTIPLIER + verse;
}

/** A single verse row, or null. */
export function getVerse(db, book, chapter, verse) {
  return (
    db
      .prepare(
        'SELECT book, chapter, verse, text FROM verses ' +
          'WHERE book = ? AND chapter = ? AND verse = ?',
      )
      .get(book, chapter, verse) || null
  );
}

/** All verses in a chapter, ordered by verse. */
export function getChapter(db, book, chapter) {
  return db
    .prepare(
      'SELECT book, chapter, verse, text FROM verses ' +
        'WHERE book = ? AND chapter = ? ORDER BY verse',
    )
    .all(book, chapter);
}

/**
 * Expand a parsed reference (from shared/bible/referenceParser) into the list of
 * verse rows it covers. Handles single verses, same-chapter ranges, whole
 * chapters, chapter ranges, and cross-chapter ranges.
 */
export function expandReference(db, ref) {
  if (!ref) return [];

  // A null start verse means "from the start of the chapter"; a null end verse
  // means "through the end of the chapter" — encode both as key bounds.
  const startKey = compositeKey(ref.startChapter, ref.startVerse ?? 0);
  const endKey = compositeKey(ref.endChapter, ref.endVerse ?? KEY_MULTIPLIER - 1);

  return db
    .prepare(
      'SELECT book, chapter, verse, text FROM verses ' +
        'WHERE book = ? AND (chapter * ? + verse) BETWEEN ? AND ? ' +
        'ORDER BY chapter, verse',
    )
    .all(ref.book, KEY_MULTIPLIER, startKey, endKey);
}

/**
 * Build a safe FTS5 MATCH expression from free user text. Each token is wrapped
 * in double quotes (treated as a literal term), so punctuation and FTS operators
 * in the user's input can't produce a syntax error. Tokens are implicitly ANDed.
 */
function buildMatchExpression(query) {
  const tokens = String(query == null ? '' : query)
    .split(/\s+/)
    .map((t) => t.replace(/"/g, '').trim())
    .filter(Boolean);
  if (tokens.length === 0) return '';
  return tokens.map((t) => `"${t}"`).join(' ');
}

/**
 * Keyword search over the FTS index. Returns rows ordered by relevance.
 * @param {object} db
 * @param {string} query
 * @param {object} [options]
 * @param {number} [options.limit=100]
 */
export function searchKeyword(db, query, options = {}) {
  const match = buildMatchExpression(query);
  if (!match) return [];

  const limit = Number.isInteger(options.limit) && options.limit > 0
    ? options.limit
    : DEFAULT_SEARCH_LIMIT;

  return db
    .prepare(
      'SELECT book, chapter, verse, text FROM verses_fts ' +
        'WHERE verses_fts MATCH ? ORDER BY rank LIMIT ?',
    )
    .all(match, limit);
}
