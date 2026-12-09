'use strict';
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('../lib/http');

const realFetch = globalThis.fetch;
const realLog = console.log;
let calls;

function mockFetch(...responders) {
  calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    const r = responders[Math.min(calls.length - 1, responders.length - 1)];
    return r(url, init);
  };
}
const json = (data, status = 200, headers = {}) => () =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } });
const hang = () => (url, init) =>
  new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason)));
const netErr = () => () => Promise.reject(new TypeError('fetch failed'));

beforeEach(() => {
  http._reset();
  console.log = () => {};
});
afterEach(() => {
  globalThis.fetch = realFetch;
  console.log = realLog;
});

test('sukses: status Online dan tersimpan di log', async () => {
  mockFetch(json({ a: 1 }));
  const r = await http.fetchJson('x', 'https://u.test/a');
  assert.equal(r.ok, true);
  assert.equal(r.status, 'Online');
  assert.deepEqual(r.data, { a: 1 });
  assert.equal(http.getLogs()[0].hasil, 'ok');
  assert.equal(http.getLogs()[0].status, 200);
});

test('retry sekali pada 5xx lalu berhasil', async () => {
  mockFetch(json({}, 503), json({ ok: true }));
  const r = await http.fetchJson('x', 'https://u.test/b');
  assert.equal(calls.length, 2);
  assert.equal(r.status, 'Online');
  const logs = http.getLogs();
  assert.equal(logs.length, 2);
  assert.equal(logs[1].hasil, 'gagal'); // percobaan pertama (lebih lama)
});

test('retry pada galat jaringan, maksimal 1x, lalu Offline', async () => {
  mockFetch(netErr());
  const r = await http.fetchJson('x', 'https://u.test/c');
  assert.equal(calls.length, 2);
  assert.equal(r.ok, false);
  assert.equal(r.status, 'Offline');
  assert.match(r.pesan, /Tidak dapat terhubung/);
  assert.equal(r.data, null);
});

test('429 di-retry dengan menghormati Retry-After', async () => {
  mockFetch(json({}, 429, { 'retry-after': '0' }), json({ v: 2 }));
  const r = await http.fetchJson('x', 'https://u.test/d');
  assert.equal(calls.length, 2);
  assert.deepEqual(r.data, { v: 2 });
});

test('Retry-After dibatasi maksimal 2 detik', () => {
  assert.equal(http.parseRetryAfter('30'), 2000);
  assert.equal(http.parseRetryAfter('1'), 1000);
});

test('tidak retry pada 4xx (404)', async () => {
  mockFetch(json({}, 404));
  const r = await http.fetchJson('x', 'https://u.test/e');
  assert.equal(calls.length, 1);
  assert.equal(r.status, 'Offline');
  assert.equal(r.httpStatus, 404);
});

test('401/403 -> pesan "Kunci ditolak", tanpa retry', async () => {
  mockFetch(json({ detail: 'no' }, 403));
  const r = await http.fetchJson('x', 'https://u.test/f');
  assert.equal(calls.length, 1);
  assert.match(r.pesan, /Kunci ditolak/);
});

test('timeout tanpa cache -> Offline dengan pesan waktu tunggu, tidak di-retry', async () => {
  mockFetch(hang());
  const r = await http.fetchJson('x', 'https://u.test/g', { timeoutMs: 50 });
  assert.equal(calls.length, 1);
  assert.equal(r.status, 'Offline');
  assert.match(r.pesan, /Waktu tunggu habis/);
  assert.equal(r.data, null);
});

test('timeout -> fallback ke cache terakhir (berlabel cachedAt), data tidak dikarang', async () => {
  mockFetch(json({ items: [1, 2] }), hang());
  const first = await http.fetchJson('x', 'https://u.test/h', { ttlMs: 0 });
  assert.equal(first.status, 'Online');
  const r = await http.fetchJson('x', 'https://u.test/h', { ttlMs: 0, timeoutMs: 50 });
  assert.equal(r.status, 'Cache');
  assert.ok(r.cachedAt);
  assert.deepEqual(r.data, { items: [1, 2] });
  assert.match(r.pesan, /Waktu tunggu habis/);
  assert.equal(http.getLogs()[0].hasil, 'cache');
});

test('cache basi lebih dari batas stale tidak dipakai', async () => {
  mockFetch(json({ a: 1 }), json({}, 500));
  await http.fetchJson('x', 'https://u.test/i', { ttlMs: 0 });
  await new Promise((r) => setTimeout(r, 5));
  const r = await http.fetchJson('x', 'https://u.test/i', { ttlMs: 0, staleMs: 1, retries: 0 });
  assert.equal(r.status, 'Offline');
  assert.equal(r.data, null);
});

test('cache segar (< TTL) dipakai tanpa memanggil upstream', async () => {
  mockFetch(json({ a: 1 }));
  await http.fetchJson('x', 'https://u.test/j');
  const r = await http.fetchJson('x', 'https://u.test/j');
  assert.equal(calls.length, 1);
  assert.equal(r.status, 'Online');
  assert.ok(r.cachedAt);
});

test('kunci tidak diatur -> "Belum diatur", fetch tidak dipanggil', async () => {
  mockFetch(json({}));
  const r = await http.fetchJson('x', 'https://u.test/k', { missingKey: 'MATCHA_API_KEY' });
  assert.equal(calls.length, 0);
  assert.equal(r.status, 'Belum diatur');
  assert.match(r.pesan, /MATCHA_API_KEY/);
});

test('modul nusajalur: tanpa MATCHA_API_KEY -> Belum diatur', async () => {
  const saved = process.env.MATCHA_API_KEY;
  delete process.env.MATCHA_API_KEY;
  mockFetch(json({ trails: [] }));
  const nj = require('../lib/nusajalur');
  const r = await nj.getTrails({});
  assert.equal(calls.length, 0);
  assert.equal(r.status, 'Belum diatur');
  assert.equal(r.data, null);
  if (saved !== undefined) process.env.MATCHA_API_KEY = saved;
});

test('modul sigap: header X-API-Key dikirim bila kunci ada', async () => {
  const saved = process.env.SIGAP_API_KEY;
  process.env.SIGAP_API_KEY = 'rahasia';
  mockFetch(json({ success: true, data: [{ id: 1 }] }));
  const r = await require('../lib/sigap').getFaskes();
  assert.equal(calls[0].init.headers['X-API-Key'], 'rahasia');
  assert.deepEqual(r.data, [{ id: 1 }]);
  assert.ok(!JSON.stringify(http.getLogs()).includes('rahasia'));
  if (saved === undefined) delete process.env.SIGAP_API_KEY;
  else process.env.SIGAP_API_KEY = saved;
});

test('sanitizeUrl menyamarkan parameter kunci', () => {
  assert.equal(http.sanitizeUrl('https://a.test/x?api_key=abc&b=1'), 'https://a.test/x?api_key=***&b=1');
});

test('gabungSumber: Offline mendominasi, Cache bila sebagian dari cache', () => {
  assert.equal(http.gabungSumber({ a: { status: 'Online' }, b: { status: 'Offline' } }).status, 'Offline');
  const c = http.gabungSumber({ a: { status: 'Online' }, b: { status: 'Cache', cachedAt: '2026-01-01T00:00:00Z' } });
  assert.equal(c.status, 'Cache');
  assert.equal(c.cachedAt, '2026-01-01T00:00:00Z');
  assert.equal(http.gabungSumber({ a: { status: 'Online' } }).status, 'Online');
});
