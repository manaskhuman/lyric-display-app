import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fetchCatalog, downloadPack } from '../main/bible/bibleCatalog.js';

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bible-cat-'));
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

// Minimal fetch stub matching the subset of the Response API we use.
function stubFetch(map) {
  return async (url) => {
    if (!(url in map)) {
      return { ok: false, status: 404, async json() { throw new Error('no'); } };
    }
    const value = map[url];
    return {
      ok: true,
      status: 200,
      async json() {
        return typeof value === 'string' ? JSON.parse(value) : value;
      },
      async arrayBuffer() {
        return value; // expected to be an ArrayBuffer/Buffer for downloads
      },
    };
  };
}

test('fetchCatalog returns the parsed manifest', async () => {
  const manifest = {
    translations: [
      { id: 'web', name: 'World English Bible', language: 'en', version: '1', size: 100, url: 'https://x/web.sqlite', checksum: 'abc' },
    ],
  };
  const fetchImpl = stubFetch({ 'https://x/catalog.json': manifest });
  const result = await fetchCatalog('https://x/catalog.json', { fetchImpl });
  assert.equal(result.translations.length, 1);
  assert.equal(result.translations[0].id, 'web');
});

test('fetchCatalog throws on a non-OK response', async () => {
  const fetchImpl = stubFetch({});
  await assert.rejects(() => fetchCatalog('https://x/missing.json', { fetchImpl }), /catalog|404|fetch/i);
});

test('fetchCatalog rejects a manifest without a translations array', async () => {
  const fetchImpl = stubFetch({ 'https://x/bad.json': { nope: true } });
  await assert.rejects(() => fetchCatalog('https://x/bad.json', { fetchImpl }), /translations/i);
});

test('downloadPack writes the file when the checksum matches', async () => {
  const dir = makeTempDir();
  const payload = Buffer.from('fake sqlite bytes');
  const checksum = sha256(payload);
  const entry = { id: 'web', url: 'https://x/web.sqlite', checksum };
  const fetchImpl = stubFetch({ 'https://x/web.sqlite': payload });

  const dest = path.join(dir, 'web.sqlite');
  const result = await downloadPack(entry, dest, { fetchImpl });
  assert.equal(result.file, dest);
  assert.equal(fs.existsSync(dest), true);
  assert.equal(fs.readFileSync(dest).toString(), 'fake sqlite bytes');
});

test('downloadPack rejects (and does not keep the file) on checksum mismatch', async () => {
  const dir = makeTempDir();
  const payload = Buffer.from('fake sqlite bytes');
  const entry = { id: 'web', url: 'https://x/web.sqlite', checksum: 'deadbeef' };
  const fetchImpl = stubFetch({ 'https://x/web.sqlite': payload });

  const dest = path.join(dir, 'web.sqlite');
  await assert.rejects(() => downloadPack(entry, dest, { fetchImpl }), /checksum/i);
  assert.equal(fs.existsSync(dest), false);
});
