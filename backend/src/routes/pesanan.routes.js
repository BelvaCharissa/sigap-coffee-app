/**
 * Pesanan / reservasi obat (bagian bounded context Ketersediaan Obat).
 * Warga memesan untuk diambil sendiri, Mitra pengelola faskes memproses statusnya.
 */
const express = require('express');
const { db, simpan } = require('../data/store');
const PenghitungStatusStok = require('../domain/PenghitungStatusStok');
const { verifyUserToken } = require('../middleware/auth');
const { gagal, teks, angka, idBaru } = require('./util');

const router = express.Router();

// Perkiraan harga eceran untuk estimasi total; pembayaran tetap di apotek.
const HARGA = { obat_1: 18000, obat_2: 25000, obat_3: 8000, obat_4: 22000, obat_5: 15000, obat_6: 12000, obat_7: 30000 };
const ALUR = {
  'Menunggu konfirmasi': ['Sedang disiapkan', 'Dibatalkan'],
  'Sedang disiapkan': ['Siap diambil', 'Dibatalkan'],
  'Siap diambil': ['Selesai'],
  Selesai: [],
  Dibatalkan: [],
};

const pengelola = (user, faskesId) =>
  user.role === 'Admin' || (user.role === 'Mitra' && db.faskes.some((f) => f.id === faskesId && f.pemilikId === user.id));

router.get('/pesanan', verifyUserToken, (req, res) => {
  const u = req.user;
  const data = db.pesanan.filter((p) => u.role === 'Admin' || p.pembeliId === u.id || pengelola(u, p.faskesId));
  res.json({ success: true, data });
});

router.post('/pesanan', verifyUserToken, (req, res) => {
  const faskes = db.faskes.find((f) => f.id === req.body?.faskesId);
  const obat = db.obat.find((o) => o.id === req.body?.obatId);
  const jumlah = angka(req.body?.jumlah) ?? 1;
  if (!faskes) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Faskes tidak ditemukan.');
  if (!obat) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Obat tidak ditemukan.');
  if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 5) return gagal(res, 400, 'VALIDASI', 'Jumlah harus 1 sampai 5.');
  if (obat.golongan === 'Obat Keras') return gagal(res, 422, 'BUTUH_RESEP', `${obat.nama} adalah obat keras dan butuh resep dokter, tidak bisa dipesan lewat aplikasi.`);

  const stok = PenghitungStatusStok.hitung(db.laporanStok.filter((l) => l.faskesId === faskes.id && l.obatId === obat.id));
  if (stok.status === 'Habis') return gagal(res, 409, 'STOK_HABIS', `${obat.nama} dilaporkan habis di ${faskes.nama}.`);

  const hargaSatuan = HARGA[obat.id] || 15000;
  const pesanan = {
    id: idBaru('ord'),
    faskesId: faskes.id,
    faskesNama: faskes.nama,
    obatId: obat.id,
    obatNama: obat.nama,
    jumlah,
    hargaSatuan,
    totalHarga: hargaSatuan * jumlah,
    pembeliId: req.user.id,
    pembeliNama: req.user.nama,
    catatan: teks(req.body?.catatan, 200),
    status: 'Menunggu konfirmasi',
    waktu: new Date().toISOString(),
  };
  db.pesanan.unshift(pesanan);
  simpan();
  res.status(201).json({ success: true, message: 'Pesanan terkirim ke apotek.', data: pesanan });
});

router.patch('/pesanan/:id/status', verifyUserToken, (req, res) => {
  const pesanan = db.pesanan.find((p) => p.id === req.params.id);
  if (!pesanan) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Pesanan tidak ditemukan.');
  const status = req.body?.status;
  if (!ALUR[status]) return gagal(res, 400, 'VALIDASI', `Status harus salah satu dari ${Object.keys(ALUR).join(', ')}.`);

  const olehPengelola = pengelola(req.user, pesanan.faskesId);
  const pembeliBatal = pesanan.pembeliId === req.user.id && status === 'Dibatalkan' && pesanan.status === 'Menunggu konfirmasi';
  if (!olehPengelola && !pembeliBatal) return gagal(res, 403, 'PERAN_TIDAK_CUKUP', 'Hanya apoteker pengelola faskes ini yang bisa mengubah status pesanan.');
  if (!ALUR[pesanan.status].includes(status)) return gagal(res, 409, 'ALUR_TIDAK_VALID', `Pesanan berstatus "${pesanan.status}" tidak bisa diubah ke "${status}".`);

  pesanan.status = status;
  pesanan.diperbaruiPada = new Date().toISOString();
  simpan();
  res.json({ success: true, message: `Status pesanan: ${status}.`, data: pesanan });
});

module.exports = router;
module.exports.HARGA = HARGA;
