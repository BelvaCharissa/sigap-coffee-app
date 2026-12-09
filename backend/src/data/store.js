/**
 * Penyimpanan SIGAP: satu berkas JSON di volume Docker (DATA_DIR).
 *
 * Kenapa JSON dan bukan PostgreSQL/MongoDB: STB hanya punya RAM terbatas dan
 * core-service dibatasi 256 MB. Data SIGAP kecil (puluhan faskes, ratusan laporan),
 * jadi satu berkas JSON yang ditulis atomik (tulis ke .tmp lalu rename) sudah cukup
 * dan tidak perlu kontainer database tambahan. Data tetap ada setelah kontainer restart
 * karena DATA_DIR di-mount ke volume `sigap-data` di docker-compose.yml.
 *
 * DATA_DIR=":memory:" mematikan penulisan berkas (dipakai saat test).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const seed = require('./seedData');
const { hashPassword } = require('../security/password');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '../../data');
const IN_MEMORY = DATA_DIR === ':memory:';
const FILE = IN_MEMORY ? null : path.join(DATA_DIR, 'sigap-db.json');

function seedUsers() {
  const demoPassword = process.env.DEMO_PASSWORD || 'sigap123';
  let adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    adminPassword = crypto.randomBytes(9).toString('base64url');
    console.warn(`[store] ADMIN_PASSWORD tidak diatur. Password admin awal dibuat acak: ${adminPassword}`);
  }
  return seed.INITIAL_USERS.map(({ passwordHash, ...u }) => ({
    ...u,
    passwordHash: hashPassword(u.role === 'Admin' ? adminPassword : demoPassword),
    dibuatPada: new Date().toISOString(),
  }));
}

function dataAwal() {
  return {
    versi: 2,
    faskes: seed.INITIAL_FASKES.map((f) => ({ ...f })),
    laporanStok: seed.INITIAL_LAPORAN_STOK.map((l) => ({ ...l })),
    bahayaJalan: seed.INITIAL_BAHAYA_JALAN.map((b) => ({ ...b, konfirmasiOleh: [...b.konfirmasiOleh] })),
    users: seedUsers(),
    klaim: seed.INITIAL_KLAIM_FASKES.map((k) => ({ ...k })),
    pesanan: [],
    apiKeys: [],
    // Cache respons terakhir yang berhasil dari API kelompok lain (bukan data karangan).
    peerCache: {},
    cuaca: null,
  };
}

function muat() {
  if (!IN_MEMORY) {
    try {
      const isi = JSON.parse(fs.readFileSync(FILE, 'utf8'));
      if (isi && isi.versi === 2) return isi;
      console.warn('[store] Versi berkas data lama, dibuat ulang dari seed.');
    } catch (err) {
      if (err.code !== 'ENOENT') console.warn('[store] Berkas data tidak terbaca, dibuat ulang dari seed:', err.message);
    }
  }
  return dataAwal();
}

const db = muat();
// Data acuan (katalog obat & kartu siaga) selalu diambil dari kode supaya revisi konten langsung berlaku.
db.obat = seed.INITIAL_OBAT;
db.kartuSiaga = seed.INITIAL_KARTU_SIAGA;

let timer = null;

function tulisSekarang() {
  if (IN_MEMORY) return;
  clearTimeout(timer);
  timer = null;
  const { obat, kartuSiaga, ...isi } = db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(isi));
  fs.renameSync(tmp, FILE);
}

/** Tandai data berubah; ditulis ke disk paling lambat 300 ms kemudian (menggabungkan tulisan beruntun). */
function simpan() {
  if (IN_MEMORY || timer) return;
  timer = setTimeout(() => {
    try {
      tulisSekarang();
    } catch (err) {
      console.error('[store] Gagal menyimpan data:', err.message);
    }
  }, 300);
}

/** Kembalikan semua data ke kondisi seed (dipakai test dan skrip reset). */
function reset() {
  const baru = dataAwal();
  for (const k of Object.keys(db)) if (!['obat', 'kartuSiaga'].includes(k)) delete db[k];
  Object.assign(db, baru);
  simpan();
}

if (!IN_MEMORY) {
  // Pastikan berkas ada sejak awal dan tulisan terakhir tidak hilang saat kontainer dihentikan.
  try { tulisSekarang(); } catch (err) { console.error('[store] Tidak bisa menulis ke', DATA_DIR, err.message); }
  for (const sinyal of ['SIGTERM', 'SIGINT']) {
    process.once(sinyal, () => {
      try { tulisSekarang(); } catch (_) {}
      process.exit(0);
    });
  }
}

module.exports = { db, simpan, reset, tulisSekarang, DATA_DIR };
