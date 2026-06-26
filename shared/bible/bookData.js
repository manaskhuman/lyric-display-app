// [bible-module] Canonical book metadata for the Bible module.
// Pure data + resolution helpers — no Node/Electron/DOM dependencies, so this
// module is safely shared by the main process, the server, and the renderer.

/**
 * The 66-book Protestant canon, in canonical order.
 *
 * Each entry:
 *   id         1-based canonical position (1 = Genesis ... 66 = Revelation)
 *   name       Canonical English display name
 *   osis       OSIS abbreviation (the stable id used by import formats)
 *   chapters   Number of chapters
 *   testament  'OT' | 'NT'
 *   aliases    Lowercased English names/abbreviations that should resolve here
 *   hindi      Hindi (Devanagari) names that should resolve here
 *
 * Definitions are kept compact below and expanded into the public BOOKS array.
 */

// [name, osis, chapters, [englishAliases], [hindiNames]]
const OT_DEFS = [
  ['Genesis', 'Gen', 50, ['gen', 'ge', 'gn'], ['उत्पत्ति']],
  ['Exodus', 'Exod', 40, ['exod', 'exo', 'ex'], ['निर्गमन']],
  ['Leviticus', 'Lev', 27, ['lev', 'lv'], ['लैव्यव्यवस्था']],
  ['Numbers', 'Num', 36, ['num', 'nm', 'nb'], ['गिनती']],
  ['Deuteronomy', 'Deut', 34, ['deut', 'deu', 'dt'], ['व्यवस्थाविवरण']],
  ['Joshua', 'Josh', 24, ['josh', 'jos', 'jsh'], ['यहोशू']],
  ['Judges', 'Judg', 21, ['judg', 'jdg', 'jg', 'jdgs'], ['न्यायियों']],
  ['Ruth', 'Ruth', 4, ['ruth', 'rth', 'ru'], ['रूत']],
  ['1 Samuel', '1Sam', 31, ['1sam', '1sa', '1s', 'i samuel', '1 sm'], ['1 शमूएल']],
  ['2 Samuel', '2Sam', 24, ['2sam', '2sa', '2s', 'ii samuel', '2 sm'], ['2 शमूएल']],
  ['1 Kings', '1Kgs', 22, ['1kgs', '1ki', '1k', 'i kings', '1 kgs'], ['1 राजा']],
  ['2 Kings', '2Kgs', 25, ['2kgs', '2ki', '2k', 'ii kings', '2 kgs'], ['2 राजा']],
  ['1 Chronicles', '1Chr', 29, ['1chr', '1ch', 'i chronicles', '1 chron'], ['1 इतिहास']],
  ['2 Chronicles', '2Chr', 36, ['2chr', '2ch', 'ii chronicles', '2 chron'], ['2 इतिहास']],
  ['Ezra', 'Ezra', 10, ['ezra', 'ezr', 'ez'], ['एज्रा']],
  ['Nehemiah', 'Neh', 13, ['neh', 'ne'], ['नहेमायाह']],
  ['Esther', 'Esth', 10, ['esth', 'est', 'es'], ['एस्तेर']],
  ['Job', 'Job', 42, ['job', 'jb'], ['अय्यूब']],
  ['Psalms', 'Ps', 150, ['ps', 'psa', 'psalm', 'pss', 'psm'], ['भजन संहिता', 'भजन']],
  ['Proverbs', 'Prov', 31, ['prov', 'pro', 'prv', 'pr'], ['नीतिवचन']],
  ['Ecclesiastes', 'Eccl', 12, ['eccl', 'ecc', 'ec', 'qoh'], ['सभोपदेशक']],
  ['Song of Solomon', 'Song', 8, ['song', 'sos', 'song of songs', 'canticles', 'sng'], ['श्रेष्ठगीत']],
  ['Isaiah', 'Isa', 66, ['isa', 'is'], ['यशायाह']],
  ['Jeremiah', 'Jer', 52, ['jer', 'je', 'jr'], ['यिर्मयाह']],
  ['Lamentations', 'Lam', 5, ['lam', 'la'], ['विलापगीत']],
  ['Ezekiel', 'Ezek', 48, ['ezek', 'eze', 'ezk'], ['यहेजकेल']],
  ['Daniel', 'Dan', 12, ['dan', 'da', 'dn'], ['दानिय्येल']],
  ['Hosea', 'Hos', 14, ['hos', 'ho'], ['होशे']],
  ['Joel', 'Joel', 3, ['joel', 'jol', 'joe'], ['योएल']],
  ['Amos', 'Amos', 9, ['amos', 'am', 'amo'], ['आमोस']],
  ['Obadiah', 'Obad', 1, ['obad', 'oba', 'ob'], ['ओबद्याह']],
  ['Jonah', 'Jonah', 4, ['jonah', 'jon', 'jnh'], ['योना']],
  ['Micah', 'Mic', 7, ['mic', 'mc'], ['मीका']],
  ['Nahum', 'Nah', 3, ['nah', 'na'], ['नहूम']],
  ['Habakkuk', 'Hab', 3, ['hab', 'hb'], ['हबक्कूक']],
  ['Zephaniah', 'Zeph', 3, ['zeph', 'zep', 'zp'], ['सपन्याह']],
  ['Haggai', 'Hag', 2, ['hag', 'hg'], ['हाग्गै']],
  ['Zechariah', 'Zech', 14, ['zech', 'zec', 'zc'], ['जकर्याह']],
  ['Malachi', 'Mal', 4, ['mal', 'ml'], ['मलाकी']],
];

const NT_DEFS = [
  ['Matthew', 'Matt', 28, ['matt', 'mat', 'mt'], ['मत्ती']],
  ['Mark', 'Mark', 16, ['mark', 'mrk', 'mk', 'mr'], ['मरकुस']],
  ['Luke', 'Luke', 24, ['luke', 'luk', 'lk'], ['लूका']],
  ['John', 'John', 21, ['john', 'jhn', 'jn', 'joh'], ['यूहन्ना']],
  ['Acts', 'Acts', 28, ['acts', 'act', 'ac'], ['प्रेरितों के काम', 'प्रेरितों']],
  ['Romans', 'Rom', 16, ['rom', 'ro', 'rm'], ['रोमियों']],
  ['1 Corinthians', '1Cor', 16, ['1cor', '1co', 'i corinthians', '1 cor'], ['1 कुरिन्थियों']],
  ['2 Corinthians', '2Cor', 13, ['2cor', '2co', 'ii corinthians', '2 cor'], ['2 कुरिन्थियों']],
  ['Galatians', 'Gal', 6, ['gal', 'ga'], ['गलातियों']],
  ['Ephesians', 'Eph', 6, ['eph', 'ephes'], ['इफिसियों']],
  ['Philippians', 'Phil', 4, ['phil', 'php', 'pp'], ['फिलिप्पियों']],
  ['Colossians', 'Col', 4, ['col', 'co'], ['कुलुस्सियों']],
  ['1 Thessalonians', '1Thess', 5, ['1thess', '1th', 'i thessalonians', '1 thes'], ['1 थिस्सलुनीकियों']],
  ['2 Thessalonians', '2Thess', 3, ['2thess', '2th', 'ii thessalonians', '2 thes'], ['2 थिस्सलुनीकियों']],
  ['1 Timothy', '1Tim', 6, ['1tim', '1ti', 'i timothy', '1 tim'], ['1 तीमुथियुस']],
  ['2 Timothy', '2Tim', 4, ['2tim', '2ti', 'ii timothy', '2 tim'], ['2 तीमुथियुस']],
  ['Titus', 'Titus', 3, ['titus', 'tit', 'ti'], ['तीतुस']],
  ['Philemon', 'Phlm', 1, ['phlm', 'phm', 'pm', 'philem'], ['फिलेमोन']],
  ['Hebrews', 'Heb', 13, ['heb', 'hb'], ['इब्रानियों']],
  ['James', 'Jas', 5, ['jas', 'jm', 'jms'], ['याकूब']],
  ['1 Peter', '1Pet', 5, ['1pet', '1pe', '1pt', 'i peter', '1 pet'], ['1 पतरस']],
  ['2 Peter', '2Pet', 3, ['2pet', '2pe', '2pt', 'ii peter', '2 pet'], ['2 पतरस']],
  ['1 John', '1John', 5, ['1john', '1jn', '1jo', 'i john', '1 jn'], ['1 यूहन्ना']],
  ['2 John', '2John', 1, ['2john', '2jn', '2jo', 'ii john', '2 jn'], ['2 यूहन्ना']],
  ['3 John', '3John', 1, ['3john', '3jn', '3jo', 'iii john', '3 jn'], ['3 यूहन्ना']],
  ['Jude', 'Jude', 1, ['jude', 'jud', 'jd'], ['यहूदा']],
  ['Revelation', 'Rev', 22, ['rev', 're', 'rv', 'apocalypse'], ['प्रकाशितवाक्य']],
];

function buildBooks() {
  const books = [];
  let id = 0;
  for (const [name, osis, chapters, aliases, hindi] of OT_DEFS) {
    books.push({ id: ++id, name, osis, chapters, testament: 'OT', aliases, hindi });
  }
  for (const [name, osis, chapters, aliases, hindi] of NT_DEFS) {
    books.push({ id: ++id, name, osis, chapters, testament: 'NT', aliases, hindi });
  }
  return books;
}

export const BOOKS = buildBooks();
export const BOOK_COUNT = BOOKS.length;

// Normalize a name key: lowercase, collapse internal whitespace, trim.
function normalizeKey(value) {
  return String(value)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// Build a single lookup map from every resolvable string to its book.
const nameIndex = new Map();
function indexName(value, book) {
  const key = normalizeKey(value);
  if (key && !nameIndex.has(key)) {
    nameIndex.set(key, book);
  }
}

for (const book of BOOKS) {
  indexName(book.name, book);
  indexName(book.osis, book);
  for (const alias of book.aliases) indexName(alias, book);
  for (const hi of book.hindi) {
    // Hindi names: index both raw and whitespace-normalized forms.
    nameIndex.set(hi, book);
    indexName(hi, book);
  }
}

const byId = new Map(BOOKS.map((book) => [book.id, book]));

/**
 * Resolve a book by id (1-66) or by any known name/abbreviation/OSIS/Hindi name.
 * Returns the book object, or null if nothing matches.
 */
export function getBook(idOrName) {
  if (idOrName == null) return null;

  if (typeof idOrName === 'number') {
    return byId.get(idOrName) || null;
  }

  const raw = String(idOrName).trim();
  if (!raw) return null;

  // Numeric string -> treat as id.
  if (/^\d+$/.test(raw)) {
    return byId.get(Number(raw)) || null;
  }

  // Try a direct match before lowercasing (covers Devanagari spacing forms).
  if (nameIndex.has(raw)) return nameIndex.get(raw);

  return nameIndex.get(normalizeKey(raw)) || null;
}

/**
 * Chapter count for a book, addressed by id or name. Returns 0 if unknown.
 */
export function getChapterCount(idOrName) {
  const book = getBook(idOrName);
  return book ? book.chapters : 0;
}
