'use strict';
/** Klien SIGAP core (microservice milik kelompok sendiri, berjalan di STB). */
const { fetchJson } = require('./http');

const NAME = 'sigap';
const baseUrl = () => (process.env.SIGAP_API_URL || 'https://coffee.stei.fun/api/v1').replace(/\/+$/, '');
const apiKey = () => process.env.SIGAP_API_KEY || '';

function keyed(path, extra = {}) {
  const key = apiKey();
  return fetchJson(NAME, baseUrl() + path, {
    ...extra,
    headers: key ? { 'X-API-Key': key } : {},
    missingKey: key ? null : 'SIGAP_API_KEY',
  });
}

/** -> hasil fetchJson; data dinormalisasi ke array (atau null bila gagal). */
async function getFaskes() {
  const r = await keyed('/public/faskes');
  return { ...r, data: r.data ? (Array.isArray(r.data.data) ? r.data.data : []) : null };
}

async function getStokSummary() {
  const r = await keyed('/public/stok-summary');
  return { ...r, data: r.data ? (Array.isArray(r.data.summary) ? r.data.summary : []) : null };
}

async function getHazards() {
  const r = await keyed('/public/hazard-alerts');
  return { ...r, data: r.data ? (Array.isArray(r.data.alerts) ? r.data.alerts : []) : null };
}

/** Cuaca tidak memerlukan API key. */
async function getCuaca() {
  const r = await fetchJson(NAME, baseUrl() + '/kondisi-jalan/cuaca');
  return { ...r, data: r.data && r.data.data && typeof r.data.data === 'object' ? r.data.data : null };
}

/** Probe kesehatan: tanpa cache, tanpa retry. */
function probe(timeoutMs = 4000) {
  return fetchJson(NAME, baseUrl() + '/kondisi-jalan/cuaca', { noCache: true, retries: 0, timeoutMs });
}

module.exports = { getFaskes, getStokSummary, getHazards, getCuaca, probe, baseUrl };
