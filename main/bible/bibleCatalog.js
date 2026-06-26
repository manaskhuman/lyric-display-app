// [bible-module] Fetch the public-domain pack catalog and download packs.
// Network access reuses the fetchWithTimeout pattern from main/lyricsProviders.
// fetchImpl is injectable so the logic is testable without real network access.

import fs from 'node:fs';
import crypto from 'node:crypto';
import { fetchWithTimeout } from '../lyricsProviders/fetchWithTimeout.js';

// Default catalog manifest published on the fork's GitHub Releases.
export const DEFAULT_CATALOG_URL =
  'https://github.com/manaskhuman/lyric-display-app/releases/latest/download/catalog.json';

/**
 * Fetch and validate the catalog manifest.
 * @param {string} [url]
 * @param {object} [options]
 * @param {Function} [options.fetchImpl]  defaults to fetchWithTimeout
 * @returns {Promise<{translations: Array}>}
 */
export async function fetchCatalog(url = DEFAULT_CATALOG_URL, options = {}) {
  const fetchImpl = options.fetchImpl || fetchWithTimeout;
  const response = await fetchImpl(url);
  if (!response || !response.ok) {
    const status = response ? response.status : 'no response';
    throw new Error(`Failed to fetch catalog (${status})`);
  }
  const catalog = await response.json();
  if (!catalog || !Array.isArray(catalog.translations)) {
    throw new Error('Invalid catalog: missing translations array');
  }
  return catalog;
}

function sha256Hex(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/**
 * Download a pack described by a catalog entry to destPath, verifying its
 * SHA-256 checksum. The file is written atomically (temp + rename) and removed
 * if the checksum does not match.
 *
 * @param {object} entry { id, url, checksum }
 * @param {string} destPath
 * @param {object} [options]
 * @param {Function} [options.fetchImpl]
 * @returns {Promise<{file: string, bytes: number}>}
 */
export async function downloadPack(entry, destPath, options = {}) {
  if (!entry || !entry.url) throw new Error('downloadPack requires entry.url');
  const fetchImpl = options.fetchImpl || fetchWithTimeout;

  const response = await fetchImpl(entry.url);
  if (!response || !response.ok) {
    const status = response ? response.status : 'no response';
    throw new Error(`Failed to download pack ${entry.id || ''} (${status})`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());

  if (entry.checksum) {
    const actual = sha256Hex(buffer);
    if (actual.toLowerCase() !== String(entry.checksum).toLowerCase()) {
      throw new Error(
        `Checksum mismatch for pack ${entry.id || ''}: expected ${entry.checksum}, got ${actual}`,
      );
    }
  }

  const tmp = `${destPath}.download`;
  fs.writeFileSync(tmp, buffer);
  fs.renameSync(tmp, destPath);

  return { file: destPath, bytes: buffer.length };
}
