/**
 * Bounded context Akun & Mitra (generic subdomain):
 * login/registrasi, profil, klaim faskes oleh Mitra, dan administrasi (peran & API key).
 */
const express = require('express');
const { db, simpan } = require('../data/store');
const { hashPassword, verifyPassword } = require('../security/password');
const { generateToken, verifyUserToken, requireRole, buatKeyBaru } = require('../middleware/auth');
const { gagal, akunPublik, EMAIL_RE, teks, idBaru } = require('./util');

const router = express.Router();
const PERAN = ['Warga', 'Mitra', 'Admin'];

// ---------------------------------------------------------------- Auth
router.post('/auth/login', (req, res) => {
  const email = teks(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!email || !password) return gagal(res, 400, 'VALIDASI', 'Email dan kata sandi wajib diisi.');

  const user = db.users.find((u) => u.email.toLowerCase() === email);
  // Pesan sengaja sama untuk email salah atau sandi salah, supaya tidak membocorkan email terdaftar.
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return gagal(res, 401, 'LOGIN_GAGAL', 'Email atau kata sandi tidak cocok.');
  }
  res.json({ success: true, message: `Selamat datang kembali, ${user.nama}!`, token: generateToken(user), user: akunPublik(user) });
});

router.post('/auth/register', (req, res) => {
  const nama = teks(req.body?.nama, 80);
  const email = teks(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const role = req.body?.role === 'Mitra' ? 'Mitra' : 'Warga'; // Admin tidak bisa didaftarkan sendiri

  const salah = {};
  if (nama.length < 2) salah.nama = 'Nama minimal 2 huruf.';
  if (!EMAIL_RE.test(email)) salah.email = 'Format email tidak valid.';
  if (password.length < 6) salah.password = 'Kata sandi minimal 6 karakter.';
  if (Object.keys(salah).length) return gagal(res, 400, 'VALIDASI', Object.values(salah)[0], { fields: salah });
  if (db.users.some((u) => u.email.toLowerCase() === email)) return gagal(res, 409, 'EMAIL_TERPAKAI', 'Email sudah terdaftar. Silakan masuk.');

  const user = {
    id: idBaru('usr'),
    nama,
    email,
    passwordHash: hashPassword(password),
    role,
    reputasi: 50,
    faskesTerkaitId: null,
    dibuatPada: new Date().toISOString(),
  };
  db.users.push(user);
  simpan();
  res.status(201).json({ success: true, message: 'Pendaftaran berhasil.', token: generateToken(user), user: akunPublik(user) });
});

router.get('/auth/me', verifyUserToken, (req, res) => {
  res.json({ success: true, user: akunPublik(db.users.find((u) => u.id === req.user.id)) });
});

// ---------------------------------------------------------------- Klaim faskes
router.get('/klaim', verifyUserToken, (req, res) => {
  const data = req.user.role === 'Admin' ? db.klaim : db.klaim.filter((k) => k.userId === req.user.id);
  res.json({ success: true, data });
});

router.post('/klaim', verifyUserToken, requireRole('Mitra'), (req, res) => {
  const faskes = db.faskes.find((f) => f.id === req.body?.faskesId);
  if (!faskes) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Faskes tidak ditemukan.');
  if (faskes.isClaimed) return gagal(res, 409, 'SUDAH_DIKLAIM', 'Faskes ini sudah punya pengelola terverifikasi.');
  if (db.klaim.some((k) => k.faskesId === faskes.id && k.status === 'Diajukan')) {
    return gagal(res, 409, 'KLAIM_DIPROSES', 'Klaim untuk faskes ini sedang diperiksa admin.');
  }
  const klaim = {
    id: idBaru('klm'),
    faskesId: faskes.id,
    faskesNama: faskes.nama,
    userId: req.user.id,
    userNama: req.user.nama,
    status: 'Diajukan',
    tanggalPengajuan: new Date().toISOString(),
  };
  db.klaim.push(klaim);
  simpan();
  res.status(201).json({ success: true, message: 'Klaim terkirim, menunggu pemeriksaan admin.', data: klaim });
});

function putuskanKlaim(status) {
  return (req, res) => {
    const klaim = db.klaim.find((k) => k.id === req.params.id);
    if (!klaim) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Klaim tidak ditemukan.');
    if (klaim.status !== 'Diajukan') return gagal(res, 409, 'SUDAH_DIPUTUSKAN', `Klaim ini sudah ${klaim.status.toLowerCase()}.`);
    klaim.status = status;
    klaim.tanggalVerifikasi = new Date().toISOString();
    klaim.diputuskanOleh = req.user.id;
    if (status === 'Disetujui') {
      const faskes = db.faskes.find((f) => f.id === klaim.faskesId);
      if (faskes) Object.assign(faskes, { isClaimed: true, pemilikId: klaim.userId });
      const pemilik = db.users.find((u) => u.id === klaim.userId);
      if (pemilik) pemilik.faskesTerkaitId = klaim.faskesId;
    }
    simpan();
    res.json({ success: true, message: `Klaim ${klaim.faskesNama} ${status.toLowerCase()}.`, data: klaim });
  };
}
router.post('/klaim/:id/approve', verifyUserToken, requireRole('Admin'), putuskanKlaim('Disetujui'));
router.post('/klaim/:id/reject', verifyUserToken, requireRole('Admin'), putuskanKlaim('Ditolak'));

// ---------------------------------------------------------------- Admin
// Pengganti endpoint lama /auth/switch-role: peran hanya bisa diubah Admin, bukan oleh pengguna sendiri.
router.get('/admin/users', verifyUserToken, requireRole('Admin'), (req, res) => {
  res.json({ success: true, data: db.users.map(akunPublik) });
});

router.patch('/admin/users/:id/role', verifyUserToken, requireRole('Admin'), (req, res) => {
  const role = req.body?.role;
  if (!PERAN.includes(role)) return gagal(res, 400, 'VALIDASI', `Peran harus salah satu dari ${PERAN.join(', ')}.`);
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'Pengguna tidak ditemukan.');
  if (user.id === req.user.id) return gagal(res, 409, 'TIDAK_BOLEH', 'Admin tidak bisa mengubah perannya sendiri.');
  user.role = role;
  simpan();
  res.json({ success: true, message: `Peran ${user.nama} sekarang ${role}.`, data: akunPublik(user) });
});

const keyPublik = ({ hash, ...k }) => k;

router.get('/admin/api-keys', verifyUserToken, requireRole('Admin'), (req, res) => {
  res.json({ success: true, data: db.apiKeys.map(keyPublik) });
});

router.post('/admin/api-keys', verifyUserToken, requireRole('Admin'), (req, res) => {
  const kelompok = teks(req.body?.kelompok, 60);
  if (!/^[a-z0-9][a-z0-9 _-]{1,59}$/i.test(kelompok)) return gagal(res, 400, 'VALIDASI', 'Nama kelompok wajib diisi (huruf, angka, spasi, - atau _).');
  const { key, entri } = buatKeyBaru(kelompok);
  res.status(201).json({ success: true, message: 'Simpan key ini sekarang, key tidak akan ditampilkan lagi.', key, data: keyPublik(entri) });
});

function ubahStatusKey(aktif) {
  return (req, res) => {
    const entri = db.apiKeys.find((k) => k.id === req.params.id);
    if (!entri) return gagal(res, 404, 'TIDAK_DITEMUKAN', 'API key tidak ditemukan.');
    entri.aktif = aktif;
    entri[aktif ? 'diaktifkanPada' : 'dicabutPada'] = new Date().toISOString();
    simpan();
    res.json({ success: true, message: `Key kelompok ${entri.kelompok} ${aktif ? 'diaktifkan lagi' : 'dicabut'}.`, data: keyPublik(entri) });
  };
}
router.post('/admin/api-keys/:id/revoke', verifyUserToken, requireRole('Admin'), ubahStatusKey(false));
router.post('/admin/api-keys/:id/activate', verifyUserToken, requireRole('Admin'), ubahStatusKey(true));

module.exports = router;
