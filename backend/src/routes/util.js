/** Helper kecil yang dipakai bersama oleh semua router. */

function gagal(res, status, code, message, extra = {}) {
  return res.status(status).json({ success: false, code, message, ...extra });
}

/** Data akun yang aman dikirim ke klien (tanpa passwordHash). */
function akunPublik(u) {
  if (!u) return null;
  const { passwordHash, ...rest } = u;
  return rest;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function teks(v, maks = 200) {
  return typeof v === 'string' ? v.trim().slice(0, maks) : '';
}

function angka(v) {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

function koordinatValid(lat, lng) {
  return lat !== null && lng !== null && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function jarakKm(aLat, aLng, bLat, bLng) {
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

let urut = 0;
function idBaru(awalan) {
  urut = (urut + 1) % 1000;
  return `${awalan}_${Date.now()}${String(urut).padStart(3, '0')}`;
}

module.exports = { gagal, akunPublik, EMAIL_RE, teks, angka, koordinatValid, jarakKm, idBaru };
