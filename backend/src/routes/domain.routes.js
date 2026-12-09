/**
 * Bounded context inti & pendukung SIGAP:
 * Direktori Faskes, Ketersediaan Obat (core), Kondisi Jalan, Rute Aman (core), Panduan Siaga.
 */
const express = require('express');
const { db, simpan } = require('../data/store');
const PenghitungStatusStok = require('../domain/PenghitungStatusStok');
const PenilaiKeamananRute = require('../domain/PenilaiKeamananRute');
const PemilihKartu = require('../domain/PemilihKartu');
const { verifyUserToken, requireRole } = require('../middleware/auth');
const { gagal, teks, angka, koordinatValid, jarakKm, idBaru } = require('./util');

const router = express.Router();

const JENIS_FASKES = ['Apotek', 'Klinik', 'Puskesmas', 'Rumah Sakit'];
const STATUS_STOK = ['Ada', 'Habis', 'Tidak Yakin'];
const JENIS_BAHAYA = ['Banjir', 'Longsor', 'Jalan Rusak', 'Pohon Tumbang'];
const BAHAYA_KEDALUWARSA_MS = 3 * 60 * 60 * 1000; // invariant: 3 jam tanpa konfirmasi baru

// ---------------------------------------------------------------- Health
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'sigap-core-service',
    group: 'coffee (SIGAP)',
    version: '2.0.0',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    penyimpanan: { faskes: db.faskes.length, laporanStok: db.laporanStok.length, pengguna: db.users.length },
    contexts: ['direktori-faskes', 'ketersediaan-obat', 'kondisi-jalan', 'rute-aman', 'panduan-siaga', 'akun-mitra'],
  });
});

// ---------------------------------------------------------------- Direktori Faskes
router.get('/faskes', (req, res) => {
  const q = teks(req.query.q, 80).toLowerCase();
  const kategori = teks(req.query.kategori, 30);
  let data = db.faskes;
  if (kategori && kategori !== 'Semua') data = data.filter((f) => f.jenis.toLowerCase() === kategori.toLowerCase());
  if (q) data = data.filter((f) => f.nama.toLowerCase().includes(q) || f.alamat.toLowerCase().includes(q));
  res.json({ success: true, count: data.length, data });
});

router.get('/faskes/:id', (req, res) => {
  const faskes = db.faskes.find((f) => f.id === req.params.id);
  if (!faskes) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Faskes tidak ditemukan.');
  res.json({ success: true, data: faskes });
});

router.post('/faskes', verifyUserToken, requireRole('Admin', 'Mitra'), (req, res) => {
  const nama = teks(req.body?.nama, 100);
  const jenis = teks(req.body?.jenis, 30);
  const alamat = teks(req.body?.alamat, 200);
  const lat = angka(req.body?.lat);
  const lng = angka(req.body?.lng);

  if (!nama || !alamat) return gagal(res, 400, 'VALIDASI', 'Nama dan alamat faskes wajib diisi.');
  if (!JENIS_FASKES.includes(jenis)) return gagal(res, 400, 'VALIDASI', `Jenis harus salah satu dari ${JENIS_FASKES.join(', ')}.`);
  if (!koordinatValid(lat, lng)) return gagal(res, 400, 'VALIDASI', 'Koordinat lokasi (lat/lng) tidak valid.');

  // Invariant: tolak duplikat (< 30 m dengan nama mirip)
  const n = nama.toLowerCase();
  const duplikat = db.faskes.find((f) => {
    const mirip = f.nama.toLowerCase().includes(n) || n.includes(f.nama.toLowerCase());
    return mirip && jarakKm(f.lat, f.lng, lat, lng) * 1000 < 30;
  });
  if (duplikat) return gagal(res, 409, 'DUPLIKAT', `Sudah ada "${duplikat.nama}" di lokasi yang sama (< 30 m).`);

  const faskes = {
    id: idBaru('faskes'),
    nama,
    jenis,
    alamat,
    lat,
    lng,
    telepon: teks(req.body?.telepon, 30) || '-',
    jamBuka: teks(req.body?.jamBuka, 40) || '08:00 - 21:00 WIB',
    sumberData: 'Manual',
    isClaimed: false,
    pemilikId: null,
    ditambahkanOleh: req.user.id,
  };
  db.faskes.push(faskes);
  simpan();
  res.status(201).json({ success: true, message: 'Faskes baru ditambahkan.', data: faskes });
});

// ---------------------------------------------------------------- Ketersediaan Obat (core)
router.get('/obat', (req, res) => res.json({ success: true, data: db.obat }));

router.get('/stok', (req, res) => {
  const { faskesId, obatId } = req.query;
  const pasangan = (fId, oId) => db.laporanStok.filter((l) => l.faskesId === fId && l.obatId === oId);

  if (faskesId && !db.faskes.some((f) => f.id === faskesId)) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Faskes tidak ditemukan.');
  if (obatId && !db.obat.some((o) => o.id === obatId)) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Obat tidak ditemukan.');

  if (faskesId && obatId) return res.json({ success: true, faskesId, obatId, ...PenghitungStatusStok.hitung(pasangan(faskesId, obatId)) });
  if (faskesId) {
    return res.json({ success: true, faskesId, data: db.obat.map((o) => ({ obat: o, stok: PenghitungStatusStok.hitung(pasangan(faskesId, o.id)) })) });
  }
  if (obatId) {
    return res.json({ success: true, obatId, data: db.faskes.map((f) => ({ faskes: f, stok: PenghitungStatusStok.hitung(pasangan(f.id, obatId)) })) });
  }
  // Tanpa filter: semua laporan mentah (dipakai aplikasi untuk sinkronisasi), terbaru dulu.
  res.json({ success: true, countLaporan: db.laporanStok.length, data: db.laporanStok });
});

router.post('/stok/lapor', verifyUserToken, (req, res) => {
  const { faskesId, obatId, status } = req.body || {};
  if (!faskesId || !obatId || !status) return gagal(res, 400, 'VALIDASI', 'faskesId, obatId, dan status wajib diisi.');
  if (!STATUS_STOK.includes(status)) return gagal(res, 400, 'VALIDASI', `Status harus salah satu dari ${STATUS_STOK.join(', ')}.`);
  const faskes = db.faskes.find((f) => f.id === faskesId);
  if (!faskes) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Faskes tidak ditemukan.');
  if (!db.obat.some((o) => o.id === obatId)) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Obat tidak ditemukan.');

  const { id: userId, nama: userName, role } = req.user;
  // Mitra hanya terverifikasi untuk faskes yang memang ia kelola (hasil klaim yang disetujui Admin).
  const isVerifiedMitra = role === 'Mitra' && faskes.pemilikId === userId;

  // Invariant: warga (dan mitra di faskes lain) maksimal 1 laporan per obat per faskes per jam
  if (!isVerifiedMitra && !PenghitungStatusStok.cekRateLimit(db.laporanStok, faskesId, obatId, userId)) {
    res.set('Retry-After', '3600');
    return gagal(res, 429, 'BATAS_LAPORAN', 'Kamu sudah melaporkan obat ini di faskes ini dalam 1 jam terakhir.');
  }

  const laporan = {
    id: idBaru('lap'),
    faskesId,
    obatId,
    userId,
    userName,
    role,
    status,
    catatan: teks(req.body.catatan, 200),
    timestamp: new Date().toISOString(),
    isVerifiedMitra,
  };
  db.laporanStok.unshift(laporan);

  const pelapor = db.users.find((u) => u.id === userId);
  if (pelapor) pelapor.reputasi = Math.min(100, (pelapor.reputasi || 50) + 1);
  simpan();

  const statusTerbaru = PenghitungStatusStok.hitung(db.laporanStok.filter((l) => l.faskesId === faskesId && l.obatId === obatId));
  res.status(201).json({ success: true, message: 'Laporan stok diterima.', laporan, statusTerbaru });
});

// ---------------------------------------------------------------- Kondisi Jalan
const CUACA_AWAL = { suhu: null, curahHujanMm: 0, kelembaban: null, anginKmh: null, kondisi: 'Belum ada data cuaca', isCuacaEkstrem: false };

function labelHujan(mm) {
  if (mm > 15) return 'Hujan Sangat Lebat (Peringatan Banjir)';
  if (mm > 5) return 'Hujan Sedang';
  if (mm > 0.1) return 'Gerimis Ringan';
  return 'Cerah Berawan';
}

router.get('/kondisi-jalan/cuaca', async (req, res) => {
  const lat = angka(req.query.lat) ?? -6.89;
  const lng = angka(req.query.lng) ?? 107.61;
  if (!koordinatValid(lat, lng)) return gagal(res, 400, 'VALIDASI', 'Koordinat tidak valid.');
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,rain,wind_speed_10m`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(4000), headers: { 'User-Agent': 'SIGAP-TST/2.0' } });
    if (!resp.ok) throw new Error(`Open-Meteo HTTP ${resp.status}`);
    const cur = (await resp.json()).current || {};
    const rain = cur.rain ?? 0;
    db.cuaca = {
      suhu: cur.temperature_2m ?? null,
      curahHujanMm: rain,
      kelembaban: cur.relative_humidity_2m ?? null,
      anginKmh: cur.wind_speed_10m ?? null,
      kondisi: labelHujan(rain),
      isCuacaEkstrem: rain > 15,
      lastUpdated: new Date().toISOString(),
    };
    simpan();
    return res.json({ success: true, status: 'Online', data: { ...db.cuaca, source: 'Open-Meteo' } });
  } catch (err) {
    // Fallback jujur: data cuaca terakhir yang berhasil diambil, lengkap dengan waktunya.
    if (db.cuaca) return res.json({ success: true, status: 'Cache', data: { ...db.cuaca, source: 'Cache terakhir Open-Meteo' } });
    return res.json({ success: true, status: 'Offline', message: 'Layanan cuaca sedang tidak terjangkau.', data: { ...CUACA_AWAL, source: 'Tidak tersedia' } });
  }
});

function perbaruiStatusBahaya() {
  const sekarang = Date.now();
  for (const b of db.bahayaJalan) {
    const terakhir = new Date(b.konfirmasiTerakhir || b.waktuLapor).getTime();
    b.isKedaluwarsa = sekarang - terakhir > BAHAYA_KEDALUWARSA_MS;
  }
}

router.get('/kondisi-jalan/bahaya', (req, res) => {
  perbaruiStatusBahaya();
  const semua = req.query.semua === '1';
  const data = semua ? db.bahayaJalan : db.bahayaJalan.filter((b) => !b.isKedaluwarsa);
  res.json({ success: true, count: data.length, data });
});

router.post('/kondisi-jalan/bahaya', verifyUserToken, (req, res) => {
  const jenis = teks(req.body?.jenis, 30);
  const lokasi = teks(req.body?.lokasi, 120);
  if (!JENIS_BAHAYA.includes(jenis)) return gagal(res, 400, 'VALIDASI', `Jenis harus salah satu dari ${JENIS_BAHAYA.join(', ')}.`);
  if (!lokasi) return gagal(res, 400, 'VALIDASI', 'Lokasi bahaya wajib diisi.');
  const lat = angka(req.body?.lat) ?? -6.892;
  const lng = angka(req.body?.lng) ?? 107.61;
  if (!koordinatValid(lat, lng)) return gagal(res, 400, 'VALIDASI', 'Koordinat tidak valid.');

  const isMitra = req.user.role === 'Mitra' || req.user.role === 'Admin';
  const sekarang = new Date().toISOString();
  const bahaya = {
    id: idBaru('hzd'),
    jenis,
    lokasi,
    lat,
    lng,
    deskripsi: teks(req.body?.deskripsi, 300) || `Laporan ${jenis} di ${lokasi}`,
    ketinggianAirCm: angka(req.body?.ketinggianAirCm),
    jumlahKonfirmasi: 1,
    konfirmasiOleh: [req.user.id],
    // Invariant: aktif bila ≥ 2 konfirmasi warga atau 1 dari Mitra terverifikasi
    isAktif: isMitra,
    pelaporRole: req.user.role,
    waktuLapor: sekarang,
    konfirmasiTerakhir: sekarang,
  };
  db.bahayaJalan.unshift(bahaya);
  simpan();
  res.status(201).json({
    success: true,
    message: isMitra ? 'Bahaya jalan langsung aktif (dilaporkan mitra).' : 'Laporan tercatat, aktif setelah dikonfirmasi warga lain.',
    data: bahaya,
  });
});

router.post('/kondisi-jalan/bahaya/:id/konfirmasi', verifyUserToken, (req, res) => {
  const bahaya = db.bahayaJalan.find((b) => b.id === req.params.id);
  if (!bahaya) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Laporan bahaya tidak ditemukan.');
  if (bahaya.konfirmasiOleh.includes(req.user.id)) return gagal(res, 409, 'SUDAH_KONFIRMASI', 'Kamu sudah mengonfirmasi laporan ini.');
  bahaya.konfirmasiOleh.push(req.user.id);
  bahaya.jumlahKonfirmasi += 1;
  bahaya.konfirmasiTerakhir = new Date().toISOString();
  if (bahaya.jumlahKonfirmasi >= 2) bahaya.isAktif = true;
  simpan();
  res.json({ success: true, message: 'Konfirmasi tercatat.', data: bahaya });
});

// ---------------------------------------------------------------- Rute Aman (core)
router.post('/rute-aman/hitung', (req, res) => {
  const faskes = db.faskes.find((f) => f.id === req.body?.faskesId);
  if (!faskes) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Faskes tujuan tidak ditemukan.');
  const userLat = angka(req.body?.userLat) ?? -6.8915;
  const userLng = angka(req.body?.userLng) ?? 107.6107;
  if (!koordinatValid(userLat, userLng)) return gagal(res, 400, 'VALIDASI', 'Koordinat asal tidak valid.');
  perbaruiStatusBahaya();
  const data = PenilaiKeamananRute.evaluasiRute({
    faskes,
    userLat,
    userLng,
    cuaca: db.cuaca || CUACA_AWAL,
    bahayaJalanList: db.bahayaJalan.filter((b) => !b.isKedaluwarsa),
  });
  res.json({ success: true, data });
});

// ---------------------------------------------------------------- Panduan Siaga
router.get('/kartu-siaga', (req, res) => {
  const hasil = PemilihKartu.pilih({ kartuList: db.kartuSiaga, query: req.query.q, urgensi: req.query.urgensi, cuaca: req.query.cuaca });
  res.json({
    success: true,
    count: hasil.length,
    disclaimerUmum: 'Materi bersumber dari rujukan resmi Kemenkes RI dan WHO untuk edukasi siaga dan triase awal, bukan diagnosis.',
    data: hasil,
  });
});

module.exports = router;
module.exports.perbaruiStatusBahaya = perbaruiStatusBahaya;
