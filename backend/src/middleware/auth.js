/**
 * Autentikasi & otorisasi SIGAP.
 *  - Pengguna aplikasi: JWT (Authorization: Bearer <token>), peran Warga / Mitra / Admin.
 *  - Kelompok lain: X-API-Key, satu key per kelompok, bisa dicabut Admin tanpa mengganggu kelompok lain.
 * Tidak ada rahasia bawaan di kode: JWT_SECRET dan key kelompok dibaca dari .env.
 */
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { db, simpan } = require('../data/store');
const { hashApiKey } = require('../security/password');

let JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET wajib diisi di .env saat NODE_ENV=production (jalankan ./stb-up.sh untuk membuatnya).');
  }
  JWT_SECRET = crypto.randomBytes(32).toString('hex');
  console.warn('[auth] JWT_SECRET kosong: memakai rahasia acak sementara (token hilang saat restart).');
}

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

function generateToken(user) {
  return jwt.sign(
    { id: user.id, nama: user.nama, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function bacaBearer(req) {
  const header = req.headers.authorization;
  if (!header) return { error: 'Token otentikasi tidak ditemukan. Sertakan header Authorization: Bearer <token>.' };
  const [skema, token] = header.split(' ');
  if (skema !== 'Bearer' || !token) return { error: 'Format header Authorization tidak valid. Gunakan: Bearer <token>.' };
  return { token };
}

function verifyUserToken(req, res, next) {
  const { token, error } = bacaBearer(req);
  if (error) return res.status(401).json({ success: false, code: 'TOKEN_TIDAK_ADA', message: error });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    // Peran diambil dari data terbaru, jadi perubahan peran oleh Admin langsung berlaku.
    const user = db.users.find((u) => u.id === decoded.id);
    if (!user) return res.status(401).json({ success: false, code: 'AKUN_TIDAK_ADA', message: 'Akun tidak ditemukan. Silakan masuk lagi.' });
    req.user = { id: user.id, nama: user.nama, email: user.email, role: user.role };
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      code: err.name === 'TokenExpiredError' ? 'TOKEN_KEDALUWARSA' : 'TOKEN_TIDAK_VALID',
      message: 'Sesi berakhir atau token tidak valid. Silakan masuk lagi.',
    });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: 'PERAN_TIDAK_CUKUP',
        message: `Akses ditolak: butuh peran ${roles.join(' / ')}.`,
      });
    }
    next();
  };
}

// ---------------------------------------------------------------------------
// API key per kelompok
// ---------------------------------------------------------------------------

/**
 * Daftarkan key dari .env ke registry. Format PARTNER_API_KEYS:
 *   matchabaobei:kunciA,ciciclaypot:kunciB,dosen:kunciC
 * API_KEY (format lama, satu key) tetap diterima sebagai kelompok "umum".
 * Status dicabut yang sudah tersimpan di data tidak ditimpa saat restart.
 */
function muatKeyDariEnv() {
  const pasangan = (process.env.PARTNER_API_KEYS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const i = s.indexOf(':');
      return i > 0 ? [s.slice(0, i).trim(), s.slice(i + 1).trim()] : null;
    })
    .filter((p) => p && p[0] && p[1]);
  if (process.env.API_KEY) pasangan.push(['umum', process.env.API_KEY]);

  for (const [kelompok, key] of pasangan) {
    const hash = hashApiKey(key);
    const ada = db.apiKeys.find((k) => k.hash === hash);
    if (ada) continue;
    db.apiKeys.push({
      id: `key_${crypto.randomBytes(4).toString('hex')}`,
      kelompok,
      hash,
      awalan: key.slice(0, 4),
      aktif: true,
      sumber: 'env',
      dibuatPada: new Date().toISOString(),
      terakhirDipakai: null,
      jumlahPanggilan: 0,
    });
  }
  simpan();
}

function buatKeyBaru(kelompok) {
  const key = `sgp_${crypto.randomBytes(18).toString('hex')}`;
  const entri = {
    id: `key_${crypto.randomBytes(4).toString('hex')}`,
    kelompok,
    hash: hashApiKey(key),
    awalan: key.slice(0, 8),
    aktif: true,
    sumber: 'admin',
    dibuatPada: new Date().toISOString(),
    terakhirDipakai: null,
    jumlahPanggilan: 0,
  };
  db.apiKeys.push(entri);
  simpan();
  return { key, entri };
}

// Kuota sederhana per kelompok (selain rate limit per IP di Nginx).
const KUOTA_PER_MENIT = Number(process.env.API_KEY_QUOTA_PER_MIN || 120);
const jendela = new Map(); // kelompok -> { mulai, jumlah }

function verifyApiKey(req, res, next) {
  const key = req.headers['x-api-key'];
  if (!key) {
    return res.status(401).json({ success: false, code: 'API_KEY_TIDAK_ADA', message: 'Wajib menyertakan header X-API-Key.' });
  }
  const entri = db.apiKeys.find((k) => k.hash === hashApiKey(key));
  if (!entri) {
    return res.status(401).json({ success: false, code: 'API_KEY_TIDAK_VALID', message: 'X-API-Key tidak dikenal. Minta key ke kelompok SIGAP.' });
  }
  if (!entri.aktif) {
    return res.status(403).json({ success: false, code: 'API_KEY_DICABUT', message: `Key kelompok ${entri.kelompok} sudah dicabut. Hubungi kelompok SIGAP.` });
  }

  const sekarang = Date.now();
  const w = jendela.get(entri.kelompok);
  if (!w || sekarang - w.mulai >= 60_000) {
    jendela.set(entri.kelompok, { mulai: sekarang, jumlah: 1 });
  } else if (++w.jumlah > KUOTA_PER_MENIT) {
    const tunggu = Math.ceil((w.mulai + 60_000 - sekarang) / 1000);
    res.set('Retry-After', String(tunggu));
    return res.status(429).json({ success: false, code: 'KUOTA_HABIS', message: `Kuota ${KUOTA_PER_MENIT} panggilan/menit untuk kelompok ${entri.kelompok} habis. Coba lagi dalam ${tunggu} detik.` });
  }

  entri.terakhirDipakai = new Date().toISOString();
  entri.jumlahPanggilan += 1;
  simpan();
  req.callerGroup = entri.kelompok;
  next();
}

module.exports = {
  generateToken,
  verifyUserToken,
  requireRole,
  verifyApiKey,
  muatKeyDariEnv,
  buatKeyBaru,
  JWT_SECRET,
};
