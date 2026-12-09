'use strict';
/** Utilitas respons yang bekerja di node:http maupun Vercel Node runtime. */

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, statusCode, body) {
  setCors(res);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body, null, 2));
}

function queryOf(req) {
  return new URL(req.url || '/', 'http://localhost').searchParams;
}

/**
 * Bungkus handler: CORS preflight, hanya GET, dan galat tak terduga -> 500 JSON.
 * fn(req, res, query) harus mengembalikan objek body (status 200) atau { __status, ...body }.
 */
function handler(fn) {
  return async (req, res) => {
    if (req.method === 'OPTIONS') {
      setCors(res);
      res.statusCode = 204;
      return res.end();
    }
    if (req.method !== 'GET') {
      return sendJson(res, 405, { berhasil: false, pesan: 'Metode tidak didukung. Gunakan GET.' });
    }
    try {
      const out = await fn(req, res, queryOf(req));
      const { __status = 200, ...body } = out;
      return sendJson(res, __status, body);
    } catch (e) {
      console.error(JSON.stringify({ tipe: 'galat-internal', pesan: e && e.message, stack: e && e.stack }));
      return sendJson(res, 500, { berhasil: false, pesan: 'Terjadi galat internal pada layanan integrasi.' });
    }
  };
}

module.exports = { sendJson, handler, queryOf, setCors };
