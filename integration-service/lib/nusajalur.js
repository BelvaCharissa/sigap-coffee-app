'use strict';
/** Klien API kelompok matchabaobei "NusaJalur" (FastAPI) — jalur jalan sehat & destinasi UMKM. */
const { fetchJson } = require('./http');

const NAME = 'nusajalur';
const baseUrl = () => (process.env.MATCHA_API_URL || 'https://matchabaobei.stei.fun/api/v1').replace(/\/+$/, '');
const apiKey = () => process.env.MATCHA_API_KEY || '';

// Titik pusat Kota Bandung untuk pencarian destinasi.
const BANDUNG = { lat: -6.9147, lon: 107.6098, radiusM: 15000 };

function keyed(url, extra = {}) {
  const key = apiKey();
  return fetchJson(NAME, url, {
    ...extra,
    headers: key ? { 'X-API-Key': key } : {},
    missingKey: key ? null : 'MATCHA_API_KEY',
  });
}

async function getTrails({ minKcal, maxKcal } = {}) {
  const q = new URLSearchParams();
  if (minKcal !== undefined) q.set('min_kcal', String(minKcal));
  if (maxKcal !== undefined) q.set('max_kcal', String(maxKcal));
  const qs = q.toString();
  const r = await keyed(`${baseUrl()}/public/measured-trails${qs ? '?' + qs : ''}`);
  return { ...r, data: r.data ? (Array.isArray(r.data.trails) ? r.data.trails : []) : null };
}

async function getDestinations({ lat = BANDUNG.lat, lon = BANDUNG.lon, radiusM = BANDUNG.radiusM } = {}) {
  const q = new URLSearchParams({ lat: String(lat), lon: String(lon), radius_m: String(radiusM) });
  const r = await keyed(`${baseUrl()}/public/destinations-nearby?${q}`);
  return { ...r, data: r.data ? (Array.isArray(r.data.destinations) ? r.data.destinations : []) : null };
}

/**
 * Probe kesehatan. Tanpa key pun server tetap di-probe (401/403 berarti server terjangkau).
 */
function probe(timeoutMs = 4000) {
  const key = apiKey();
  return fetchJson(NAME, `${baseUrl()}/public/measured-trails`, {
    noCache: true,
    retries: 0,
    timeoutMs,
    headers: key ? { 'X-API-Key': key } : {},
  });
}

module.exports = { getTrails, getDestinations, probe, baseUrl, apiKey, BANDUNG };
