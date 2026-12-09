'use strict';
/** Klien API kelompok KKB "ciciclaypot" — kalender acara budaya. Publik, tanpa key (~10 req/s). */
const { fetchJson } = require('./http');

const NAME = 'kkb';
const baseUrl = () => (process.env.KKB_API_URL || 'https://ciciclaypot.stei.fun/api').replace(/\/+$/, '');

async function getEvents({ from, to, minAttendance }) {
  const q = new URLSearchParams({ from, to });
  if (minAttendance !== undefined && minAttendance !== null) q.set('min_attendance', String(minAttendance));
  const r = await fetchJson(NAME, `${baseUrl()}/events?${q}`);
  return { ...r, data: r.data ? (Array.isArray(r.data.items) ? r.data.items : []) : null };
}

function probe(timeoutMs = 4000) {
  const today = new Date().toISOString().slice(0, 10);
  return fetchJson(NAME, `${baseUrl()}/events?from=${today}&to=${today}`, { noCache: true, retries: 0, timeoutMs });
}

module.exports = { getEvents, probe, baseUrl };
