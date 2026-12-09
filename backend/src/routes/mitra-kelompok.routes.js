/**
 * Integrasi antar kelompok.
 *  A. API yang KAMI sediakan untuk kelompok lain (X-API-Key per kelompok): /public/*
 *  B. Proksi cadangan ke API kelompok lain (NusaJalur/matchabaobei & KKB/ciciclaypot): /peer/*
 *     Jalur utama aplikasi adalah layanan integrasi di luar STB (folder integration-service/).
 *     Proksi ini hanya cadangan; bila kelompok lain mati, yang dikirim adalah respons terakhir
 *     yang berhasil (diberi label waktu cache) atau daftar kosong + pesan, tidak pernah data karangan.
 */
const express = require('express');
const { db, simpan } = require('../data/store');
const PenghitungStatusStok = require('../domain/PenghitungStatusStok');
const { verifyApiKey } = require('../middleware/auth');
const { perbaruiStatusBahaya } = require('./domain.routes');
const { gagal, angka, koordinatValid } = require('./util');

const router = express.Router();

// ---------------------------------------------------------------- A. API untuk kelompok lain
router.get('/public/faskes', verifyApiKey, (req, res) => {
  res.json({
    success: true,
    provider: 'SIGAP (kelompok coffee, K01)',
    kelompokPemanggil: req.callerGroup,
    data: db.faskes.map((f) => ({
      id: f.id, nama: f.nama, jenis: f.jenis, alamat: f.alamat, lat: f.lat, lng: f.lng,
      jamBuka: f.jamBuka, telepon: f.telepon, isVerified: !!f.isClaimed,
    })),
  });
});

router.get('/public/stok-summary', verifyApiKey, (req, res) => {
  const statusObat = (fId, oId) => PenghitungStatusStok.hitung(db.laporanStok.filter((l) => l.faskesId === fId && l.obatId === oId));
  const summary = db.faskes.map((f) => {
    const paracetamol = statusObat(f.id, 'obat_1');
    const oralit = statusObat(f.id, 'obat_3');
    return {
      faskesId: f.id,
      namaFaskes: f.nama,
      stokParacetamol: paracetamol.status,
      kesegaranParacetamol: paracetamol.kesegaran?.status ?? null,
      stokOralit: oralit.status,
    };
  });
  res.json({ success: true, provider: 'SIGAP Ketersediaan Obat', totalFaskes: summary.length, summary });
});

router.get('/public/hazard-alerts', verifyApiKey, (req, res) => {
  perbaruiStatusBahaya();
  const alerts = db.bahayaJalan.filter((b) => b.isAktif && !b.isKedaluwarsa);
  res.json({ success: true, provider: 'SIGAP Kondisi Jalan', totalAktif: alerts.length, alerts });
});

// ---------------------------------------------------------------- B. Proksi cadangan ke kelompok lain
const CACHE_MAKS_MS = 24 * 60 * 60 * 1000;

/** Panggil API kelompok lain; simpan respons sukses, pakai cache terakhir bila gagal. */
async function panggilKelompok(kunciCache, url, headers = {}) {
  const mulai = Date.now();
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json', ...headers }, signal: AbortSignal.timeout(5000) });
    console.log(`[peer] ${kunciCache} ${r.status} ${Date.now() - mulai}ms`);
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
    const body = await r.json();
    db.peerCache[kunciCache] = { body, waktu: new Date().toISOString() };
    simpan();
    return { status: 'Online', body };
  } catch (err) {
    console.log(`[peer] ${kunciCache} gagal: ${err.message}`);
    const cache = db.peerCache[kunciCache];
    const pesan = err.status === 401 || err.status === 403 ? 'API key ditolak kelompok tujuan.'
      : err.status === 429 ? 'Terlalu banyak permintaan ke kelompok tujuan (429).'
      : err.name === 'TimeoutError' ? 'Kelompok tujuan tidak menjawab dalam 5 detik.'
      : 'Layanan kelompok tujuan sedang tidak terjangkau.';
    if (cache && Date.now() - new Date(cache.waktu).getTime() < CACHE_MAKS_MS) {
      return { status: 'Cache', cachedAt: cache.waktu, pesan, body: cache.body };
    }
    return { status: 'Offline', pesan, body: null };
  }
}

// NusaJalur (kelompok matchabaobei): rute jalan kaki budaya terukur (langkah, kkal, durasi).
router.get('/peer/matchabaobei', async (req, res) => {
  const base = (process.env.MATCHA_API_URL || '').replace(/\/+$/, '');
  const key = process.env.MATCHA_API_KEY;
  if (!base || !key) return res.json({ success: false, status: 'Belum diatur', pesan: 'MATCHA_API_URL / MATCHA_API_KEY belum diisi di .env.', total: 0, data: [] });
  const qs = new URLSearchParams();
  for (const k of ['min_kcal', 'max_kcal']) if (angka(req.query[k]) !== null) qs.set(k, String(angka(req.query[k])));
  const path = process.env.MATCHA_API_PATH || '/public/measured-trails';
  const hasil = await panggilKelompok(`matcha:${qs}`, `${base}${path}${qs.size ? `?${qs}` : ''}`, { 'X-API-Key': key });
  const { body, ...info } = hasil;
  res.json({ success: !!body, ...info, total: body?.total_trails ?? 0, data: Array.isArray(body?.trails) ? body.trails : [] });
});

router.get('/peer/matchabaobei/nearby', async (req, res) => {
  const lat = angka(req.query.lat);
  const lon = angka(req.query.lon);
  if (!koordinatValid(lat, lon)) return gagal(res, 400, 'VALIDASI', 'Parameter lat dan lon wajib diisi dan valid.');
  const base = (process.env.MATCHA_API_URL || '').replace(/\/+$/, '');
  const key = process.env.MATCHA_API_KEY;
  if (!base || !key) return res.json({ success: false, status: 'Belum diatur', total: 0, data: [] });
  const radius = Math.min(20000, Math.max(100, angka(req.query.radius_m) ?? 1000));
  const qs = new URLSearchParams({ lat: String(lat), lon: String(lon), radius_m: String(radius) });
  const hasil = await panggilKelompok(`matcha-nearby:${qs}`, `${base}/public/destinations-nearby?${qs}`, { 'X-API-Key': key });
  const { body, ...info } = hasil;
  res.json({ success: !!body, ...info, total: body?.total_found ?? 0, data: Array.isArray(body?.destinations) ? body.destinations : [] });
});

// KKB (kelompok ciciclaypot): acara budaya besar di Bandung Raya.
function normalisasiAcara(ev) {
  return {
    id: ev.id,
    nama: ev.name || ev.nama || 'Acara budaya',
    deskripsi: ev.description || ev.deskripsi || '',
    tanggal: ev.start_date || ev.tanggal,
    tanggalSelesai: ev.end_date || ev.start_date || ev.tanggal,
    setting: ev.setting || null,
    lokasi: ev.location_text || ev.lokasi || '',
    latitude: ev.location?.lat ?? ev.latitude ?? null,
    longitude: ev.location?.lon ?? ev.longitude ?? null,
    estimasiPengunjung: ev.expected_attendance ?? ev.estimasi_pengunjung ?? null,
    tanggalPasti: ev.date_confirmed ?? null,
  };
}

router.get('/peer/kkb', async (req, res) => {
  const base = (process.env.KKB_API_URL || `https://${process.env.KKB_SUBDOMAIN || 'ciciclaypot'}.stei.fun/api`).replace(/\/+$/, '');
  const hariIni = new Date().toISOString().slice(0, 10);
  const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '') ? req.query.from : hariIni;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '') ? req.query.to : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const minAttendance = Math.max(0, angka(req.query.min_attendance) ?? 500);
  const qs = new URLSearchParams({ from, to, min_attendance: String(minAttendance) });
  const hasil = await panggilKelompok(`kkb:${qs}`, `${base}/events?${qs}`);
  const { body, ...info } = hasil;
  const items = Array.isArray(body) ? body : body?.items || body?.data || [];
  res.json({ success: !!body, ...info, sumber: base, data: items.map(normalisasiAcara) });
});

module.exports = router;
module.exports.normalisasiAcara = normalisasiAcara;
