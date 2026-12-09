'use strict';

const R_KM = 6371.0088;
const rad = (d) => (d * Math.PI) / 180;

const angka = (v) => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));
function validKoordinat(lat, lng) {
  return angka(lat) && angka(lng);
}

/** Jarak great-circle (km) antara dua titik. Mengembalikan NaN jika koordinat tidak valid. */
function haversineKm(lat1, lon1, lat2, lon2) {
  if (!validKoordinat(lat1, lon1) || !validKoordinat(lat2, lon2)) return NaN;
  [lat1, lon1, lat2, lon2] = [lat1, lon1, lat2, lon2].map(Number);
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * n item terdekat dari titik (lat, lon). Item tanpa koordinat valid dilewati.
 * getLatLng(item) -> [lat, lon]. Hasil: [{ item, jarakKm }] terurut naik.
 */
function terdekat(items, lat, lon, n, getLatLng = (x) => [x.lat, x.lng]) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => {
      const [la, lo] = getLatLng(item);
      return { item, jarakKm: haversineKm(lat, lon, la, lo) };
    })
    .filter((x) => Number.isFinite(x.jarakKm))
    .sort((a, b) => a.jarakKm - b.jarakKm)
    .slice(0, n);
}

const bulat = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

module.exports = { haversineKm, terdekat, bulat };
