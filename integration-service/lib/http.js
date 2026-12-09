'use strict';
/**
 * Lapisan HTTP tahan gangguan untuk semua pemanggilan upstream.
 *
 * - fetchJson(): timeout (AbortSignal.timeout), 1x retry untuk galat jaringan / 5xx / 429
 *   (menghormati Retry-After maks 2 dtk), TIDAK retry untuk 4xx lain maupun timeout
 *   (agar total waktu tetap di bawah batas fungsi serverless).
 * - Cache in-memory per URL: segar 60 dtk (langsung dipakai), basi-saat-galat s.d. 24 jam.
 *   CATATAN: di Vercel, memori bersifat per-instance & sementara; cache hilang saat cold start.
 * - Log panggilan: ring buffer 50 entri + console.log satu baris JSON per panggilan
 *   (log Vercel menjadi bukti pemanggilan).
 *
 * fetchJson TIDAK PERNAH melempar error; selalu mengembalikan objek hasil:
 *   { ok, data, status:'Online'|'Cache'|'Offline'|'Belum diatur', cachedAt?, pesan?, httpStatus?, ms }
 * Tidak pernah ada data karangan: gagal => data cache terakhir (berlabel cachedAt) atau null.
 */

const DEFAULT_TIMEOUT_MS = 4500;
const FRESH_TTL_MS = 60 * 1000;
const STALE_MAX_MS = 24 * 60 * 60 * 1000;
const MAX_RETRY_AFTER_MS = 2000;
const DEFAULT_BACKOFF_MS = 300;
const LOG_MAX = 50;

const cache = new Map(); // key -> { data, at }
const logs = []; // ring buffer

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Hapus parameter sensitif dari URL sebelum dicatat. */
function sanitizeUrl(url) {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) {
      if (/key|token|secret|password/i.test(k)) u.searchParams.set(k, '***');
    }
    return u.toString();
  } catch {
    return String(url);
  }
}

function catatLog(entry) {
  const rec = {
    waktu: new Date().toISOString(),
    upstream: entry.upstream,
    url: sanitizeUrl(entry.url),
    status: entry.status,
    ms: entry.ms,
    hasil: entry.hasil,
  };
  if (entry.pesan) rec.pesan = entry.pesan;
  logs.push(rec);
  if (logs.length > LOG_MAX) logs.splice(0, logs.length - LOG_MAX);
  // Satu baris per panggilan -> bukti di log Vercel / terminal.
  console.log(JSON.stringify({ tipe: 'panggilan-upstream', ...rec }));
  return rec;
}

function getLogs() {
  return logs.slice().reverse(); // terbaru dulu
}

function parseRetryAfter(value) {
  if (!value) return DEFAULT_BACKOFF_MS;
  const secs = Number(value);
  let ms;
  if (Number.isFinite(secs)) ms = secs * 1000;
  else {
    const t = Date.parse(value);
    ms = Number.isFinite(t) ? t - Date.now() : DEFAULT_BACKOFF_MS;
  }
  return Math.max(0, Math.min(MAX_RETRY_AFTER_MS, ms));
}

/** Pesan bahasa Indonesia yang membedakan jenis kegagalan. */
function pesanGagal(err) {
  if (err.kind === 'timeout') return `Waktu tunggu habis (${err.timeoutMs} ms) — layanan tidak merespons`;
  if (err.kind === 'network') return `Tidak dapat terhubung ke layanan (offline/DNS/jaringan): ${err.message}`;
  if (err.kind === 'http') {
    const s = err.httpStatus;
    if (s === 401 || s === 403) return `Kunci ditolak (HTTP ${s}) — periksa API key`;
    if (s === 429) return 'Terlalu banyak permintaan (HTTP 429) — kena batas laju (rate limit)';
    if (s === 404) return 'Endpoint tidak ditemukan (HTTP 404)';
    if (s === 530 || s === 1033) return `Layanan sedang offline (HTTP ${s}, tunnel Cloudflare tidak aktif)`;
    if (s >= 500) return `Layanan sedang bermasalah (HTTP ${s})`;
    return `Permintaan ditolak layanan (HTTP ${s})`;
  }
  if (err.kind === 'parse') return 'Respons layanan bukan JSON yang valid';
  return `Galat tidak dikenal: ${err.message}`;
}

async function satuPercobaan(url, headers, timeoutMs) {
  let resp;
  try {
    resp = await fetch(url, {
      headers: { Accept: 'application/json', ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    const isTimeout = e && (e.name === 'TimeoutError' || e.name === 'AbortError');
    const err = new Error(e && e.cause && e.cause.code ? e.cause.code : (e && e.message) || 'fetch gagal');
    err.kind = isTimeout ? 'timeout' : 'network';
    err.timeoutMs = timeoutMs;
    throw err;
  }
  if (!resp.ok) {
    const err = new Error(`HTTP ${resp.status}`);
    err.kind = 'http';
    err.httpStatus = resp.status;
    err.retryAfter = resp.headers && resp.headers.get ? resp.headers.get('retry-after') : null;
    throw err;
  }
  try {
    const data = await resp.json();
    return { data, httpStatus: resp.status };
  } catch (e) {
    const err = new Error('JSON tidak valid');
    err.kind = 'parse';
    err.httpStatus = resp.status;
    throw err;
  }
}

function bolehRetry(err) {
  if (err.kind === 'network') return true;
  if (err.kind === 'http') return err.httpStatus >= 500 || err.httpStatus === 429;
  return false; // timeout, parse, 4xx
}

/**
 * @param {string} name   nama upstream (untuk log), mis. 'sigap', 'kkb', 'nusajalur'
 * @param {string} url
 * @param {object} [opts]
 * @param {object} [opts.headers]
 * @param {number} [opts.timeoutMs=4500]
 * @param {number} [opts.retries=1]
 * @param {boolean} [opts.noCache=false]  lewati cache sepenuhnya (untuk health probe)
 * @param {number} [opts.ttlMs=60000]
 * @param {number} [opts.staleMs=86400000]
 * @param {string|null} [opts.missingKey] jika diisi (nama env var), panggilan tidak dilakukan -> 'Belum diatur'
 */
async function fetchJson(name, url, opts = {}) {
  const {
    headers = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retries = 1,
    noCache = false,
    ttlMs = FRESH_TTL_MS,
    staleMs = STALE_MAX_MS,
    missingKey = null,
  } = opts;

  if (missingKey) {
    const pesan = `Variabel lingkungan ${missingKey} kosong; panggilan tidak dilakukan`;
    catatLog({ upstream: name, url, status: 'tanpa-kunci', ms: 0, hasil: 'gagal', pesan });
    return { ok: false, data: null, status: 'Belum diatur', pesan, ms: 0 };
  }

  const key = url;
  const now = Date.now();
  const cached = noCache ? null : cache.get(key);
  if (cached && now - cached.at < ttlMs) {
    return {
      ok: true,
      data: cached.data,
      status: 'Online',
      cachedAt: new Date(cached.at).toISOString(),
      pesan: 'Data segar dari cache (< 60 detik)',
      ms: 0,
    };
  }

  const t0 = Date.now();
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ta = Date.now();
    try {
      const { data, httpStatus } = await satuPercobaan(url, headers, timeoutMs);
      const ms = Date.now() - ta;
      if (!noCache) cache.set(key, { data, at: Date.now() });
      catatLog({ upstream: name, url, status: httpStatus, ms, hasil: 'ok' });
      return { ok: true, data, status: 'Online', httpStatus, ms: Date.now() - t0 };
    } catch (err) {
      lastErr = err;
      const ms = Date.now() - ta;
      const akanRetry = attempt < retries && bolehRetry(err);
      const statusLog = err.httpStatus || err.kind;
      if (akanRetry) {
        catatLog({ upstream: name, url, status: statusLog, ms, hasil: 'gagal', pesan: pesanGagal(err) + ' — mencoba ulang' });
        const wait = err.httpStatus === 429 ? parseRetryAfter(err.retryAfter) : DEFAULT_BACKOFF_MS;
        await sleep(wait);
        continue;
      }
      // Kegagalan final: coba cache basi (stale-if-error)
      const pesan = pesanGagal(err);
      const stale = noCache ? null : cache.get(key);
      if (stale && Date.now() - stale.at < staleMs) {
        catatLog({ upstream: name, url, status: statusLog, ms, hasil: 'cache', pesan });
        return {
          ok: true,
          data: stale.data,
          status: 'Cache',
          cachedAt: new Date(stale.at).toISOString(),
          pesan: `${pesan}. Menampilkan data terakhir yang berhasil diambil.`,
          httpStatus: err.httpStatus,
          ms: Date.now() - t0,
        };
      }
      catatLog({ upstream: name, url, status: statusLog, ms, hasil: 'gagal', pesan });
      return {
        ok: false,
        data: null,
        status: 'Offline',
        pesan: `${pesan}. Belum ada data cache.`,
        httpStatus: err.httpStatus,
        errorKind: err.kind,
        ms: Date.now() - t0,
      };
    }
  }
  /* istanbul ignore next */
  return { ok: false, data: null, status: 'Offline', pesan: pesanGagal(lastErr || new Error('?')), ms: Date.now() - t0 };
}

/** Ringkas hasil fetchJson menjadi objek `sumber` untuk respons. */
function keSumber(hasil) {
  const s = { status: hasil.status };
  if (hasil.cachedAt) s.cachedAt = hasil.cachedAt;
  if (hasil.pesan) s.pesan = hasil.pesan;
  return s;
}

/** Gabungkan beberapa sumber (mis. 4 endpoint SIGAP) menjadi satu status. */
function gabungSumber(map) {
  const entries = Object.entries(map);
  const statuses = entries.map(([, v]) => v.status);
  let status = 'Online';
  if (statuses.includes('Offline')) status = 'Offline';
  else if (statuses.includes('Belum diatur')) status = 'Belum diatur';
  else if (statuses.includes('Cache')) status = 'Cache';
  const out = { status };
  const cachedAts = entries.map(([, v]) => v.cachedAt).filter(Boolean).sort();
  if (status === 'Cache' && cachedAts.length) out.cachedAt = cachedAts[0];
  const pesan = entries.filter(([, v]) => v.status !== 'Online').map(([k, v]) => `${k}: ${v.status}${v.pesan ? ' — ' + v.pesan : ''}`);
  if (pesan.length) out.pesan = pesan.join(' | ');
  out.detail = map;
  return out;
}

function _reset() {
  cache.clear();
  logs.length = 0;
}

module.exports = {
  fetchJson,
  getLogs,
  keSumber,
  gabungSumber,
  sanitizeUrl,
  parseRetryAfter,
  _reset,
  DEFAULT_TIMEOUT_MS,
};
