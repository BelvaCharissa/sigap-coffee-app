'use strict';
/** GET /api/health — status layanan integrasi + keterjangkauan tiap upstream (probe paralel, ~4 dtk). */
const { handler } = require('../lib/respond');
const { sanitizeUrl } = require('../lib/http');
const sigap = require('../lib/sigap');
const kkb = require('../lib/kkb');
const nusajalur = require('../lib/nusajalur');

const MULAI = Date.now();
const PROBE_TIMEOUT_MS = 4000;

function ringkas(r, { butuhKey, keyAda, keyEnv }) {
  const terjangkau = r.ok || (typeof r.httpStatus === 'number' && r.httpStatus < 500);
  let status;
  let pesan = r.pesan;
  if (r.ok) status = 'Online';
  else if (r.httpStatus === 401 || r.httpStatus === 403) {
    if (butuhKey && !keyAda) {
      status = 'Belum diatur';
      pesan = `Server terjangkau (HTTP ${r.httpStatus}), tetapi ${keyEnv} belum diatur`;
    } else status = 'Kunci ditolak';
  } else if (butuhKey && !keyAda) {
    status = terjangkau ? 'Belum diatur' : 'Offline';
    pesan = `${r.pesan ? r.pesan + ' ' : ''}${keyEnv} juga belum diatur.`;
  } else status = terjangkau ? 'Online' : 'Offline';
  const out = { status, terjangkau, ms: r.ms };
  if (r.httpStatus) out.httpStatus = r.httpStatus;
  if (pesan && status !== 'Online') out.pesan = pesan;
  return out;
}

module.exports = handler(async () => {
  const [s, k, n] = await Promise.all([
    sigap.probe(PROBE_TIMEOUT_MS),
    kkb.probe(PROBE_TIMEOUT_MS),
    nusajalur.probe(PROBE_TIMEOUT_MS),
  ]);
  const sigapKey = !!process.env.SIGAP_API_KEY;
  const matchaKey = !!process.env.MATCHA_API_KEY;
  return {
    berhasil: true,
    layanan: 'sigap-integration-service',
    status: 'ok',
    waktu: new Date().toISOString(),
    uptimeDetik: Math.round((Date.now() - MULAI) / 1000),
    lingkungan: process.env.VERCEL ? 'vercel' : 'lokal',
    upstream: {
      sigap: {
        nama: 'SIGAP core (STB)',
        url: sanitizeUrl(sigap.baseUrl()),
        kunciDiatur: sigapKey,
        ...ringkas(s, { butuhKey: false }),
      },
      kkb: {
        nama: 'KKB ciciclaypot — kalender acara budaya',
        url: sanitizeUrl(kkb.baseUrl()),
        ...ringkas(k, { butuhKey: false }),
      },
      nusajalur: {
        nama: 'NusaJalur (matchabaobei) — jalur jalan sehat',
        url: sanitizeUrl(nusajalur.baseUrl()),
        kunciDiatur: matchaKey,
        ...ringkas(n, { butuhKey: true, keyAda: matchaKey, keyEnv: 'MATCHA_API_KEY' }),
      },
    },
  };
});
