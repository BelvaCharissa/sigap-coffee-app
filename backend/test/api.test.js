/**
 * Uji integrasi API core-service: menjalankan Express di port acak lalu memanggil
 * endpoint sungguhan dengan fetch. Data di memori (DATA_DIR=:memory:).
 */
process.env.DATA_DIR = ':memory:';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'rahasia-khusus-test';
process.env.DEMO_PASSWORD = 'sandi-demo';
process.env.ADMIN_PASSWORD = 'sandi-admin';
process.env.PARTNER_API_KEYS = 'kelompokuji:key-uji-123,kelompoklain:key-lain-456';
process.env.API_KEY_QUOTA_PER_MIN = '1000';

const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const { reset } = require('../src/data/store');
const { muatKeyDariEnv } = require('../src/middleware/auth');

let server;
let base;

test.before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
test.after(() => server.close());
test.beforeEach(() => {
  reset();
  muatKeyDariEnv();
});

async function api(method, path, { body, token, key } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (key) headers['X-API-Key'] = key;
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

async function masuk(email, password = 'sandi-demo') {
  const r = await api('POST', '/auth/login', { body: { email, password } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.token;
}

test('health menjawab 200', async () => {
  const r = await api('GET', '/health');
  assert.equal(r.status, 200);
  assert.equal(r.body.status, 'ok');
});

test('login: password kosong ditolak 400, password salah ditolak 401', async () => {
  const kosong = await api('POST', '/auth/login', { body: { email: 'indah@sigap.itb.ac.id' } });
  assert.equal(kosong.status, 400);
  const salah = await api('POST', '/auth/login', { body: { email: 'indah@sigap.itb.ac.id', password: 'bukan-ini' } });
  assert.equal(salah.status, 401);
  assert.equal(salah.body.token, undefined);
});

test('login benar mengembalikan JWT dan tidak membocorkan passwordHash', async () => {
  const r = await api('POST', '/auth/login', { body: { email: 'indah@sigap.itb.ac.id', password: 'sandi-demo' } });
  assert.equal(r.status, 200);
  assert.ok(r.body.token);
  assert.equal(r.body.user.passwordHash, undefined);
  const me = await api('GET', '/auth/me', { token: r.body.token });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.passwordHash, undefined);
});

test('register: validasi, tidak bisa daftar sebagai Admin, email ganda 409', async () => {
  const pendek = await api('POST', '/auth/register', { body: { nama: 'Uji', email: 'uji@contoh.id', password: '123' } });
  assert.equal(pendek.status, 400);
  const ok = await api('POST', '/auth/register', { body: { nama: 'Uji', email: 'uji@contoh.id', password: 'rahasia1', role: 'Admin' } });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.user.role, 'Warga');
  const lagi = await api('POST', '/auth/register', { body: { nama: 'Uji', email: 'UJI@contoh.id', password: 'rahasia1' } });
  assert.equal(lagi.status, 409);
});

test('endpoint switch-role sudah dihapus (404) dan ubah peran hanya oleh Admin', async () => {
  const warga = await masuk('indah@sigap.itb.ac.id');
  const lama = await api('POST', '/auth/switch-role', { token: warga, body: { targetRole: 'Admin' } });
  assert.equal(lama.status, 404);
  const ditolak = await api('PATCH', '/admin/users/usr_warga_1/role', { token: warga, body: { role: 'Admin' } });
  assert.equal(ditolak.status, 403);
  const admin = await masuk('admin@sigap.stei.fun', 'sandi-admin');
  const ok = await api('PATCH', '/admin/users/usr_warga_1/role', { token: admin, body: { role: 'Mitra' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.role, 'Mitra');
});

test('lapor stok wajib login, status divalidasi, rate limit 1 jam -> 429', async () => {
  const tanpaLogin = await api('POST', '/stok/lapor', { body: { faskesId: 'faskes_2', obatId: 'obat_1', status: 'Ada' } });
  assert.equal(tanpaLogin.status, 401);
  const token = await masuk('indah@sigap.itb.ac.id');
  const statusAneh = await api('POST', '/stok/lapor', { token, body: { faskesId: 'faskes_2', obatId: 'obat_1', status: 'Banyak' } });
  assert.equal(statusAneh.status, 400);
  const faskesAsing = await api('POST', '/stok/lapor', { token, body: { faskesId: 'faskes_x', obatId: 'obat_1', status: 'Ada' } });
  assert.equal(faskesAsing.status, 404);
  const pertama = await api('POST', '/stok/lapor', { token, body: { faskesId: 'faskes_2', obatId: 'obat_2', status: 'Habis' } });
  assert.equal(pertama.status, 201);
  const kedua = await api('POST', '/stok/lapor', { token, body: { faskesId: 'faskes_2', obatId: 'obat_2', status: 'Ada' } });
  assert.equal(kedua.status, 429);
});

test('mitra hanya terverifikasi di faskes yang ia kelola', async () => {
  const mitra = await masuk('belva@sigap.itb.ac.id');
  const milik = await api('POST', '/stok/lapor', { token: mitra, body: { faskesId: 'faskes_1', obatId: 'obat_2', status: 'Ada' } });
  assert.equal(milik.body.laporan.isVerifiedMitra, true);
  const bukanMilik = await api('POST', '/stok/lapor', { token: mitra, body: { faskesId: 'faskes_3', obatId: 'obat_2', status: 'Ada' } });
  assert.equal(bukanMilik.body.laporan.isVerifiedMitra, false);
});

test('tambah faskes: warga 403, duplikat < 30 m 409', async () => {
  const warga = await masuk('indah@sigap.itb.ac.id');
  const data = { nama: 'Apotek Kimia Farma Dago', jenis: 'Apotek', alamat: 'Dago', lat: -6.8924, lng: 107.6105 };
  assert.equal((await api('POST', '/faskes', { token: warga, body: data })).status, 403);
  const admin = await masuk('admin@sigap.stei.fun', 'sandi-admin');
  assert.equal((await api('POST', '/faskes', { token: admin, body: data })).status, 409);
  const baru = await api('POST', '/faskes', { token: admin, body: { ...data, nama: 'Apotek Uji Baru', lat: -6.9 } });
  assert.equal(baru.status, 201);
});

test('bahaya jalan dari warga aktif setelah 2 konfirmasi', async () => {
  const indah = await masuk('indah@sigap.itb.ac.id');
  const lapor = await api('POST', '/kondisi-jalan/bahaya', { token: indah, body: { jenis: 'Banjir', lokasi: 'Jl. Uji' } });
  assert.equal(lapor.status, 201);
  assert.equal(lapor.body.data.isAktif, false);
  const ulang = await api('POST', `/kondisi-jalan/bahaya/${lapor.body.data.id}/konfirmasi`, { token: indah });
  assert.equal(ulang.status, 409);
  const r = await api('POST', '/auth/register', { body: { nama: 'Warga Dua', email: 'dua@contoh.id', password: 'rahasia1' } });
  const konfirmasi = await api('POST', `/kondisi-jalan/bahaya/${lapor.body.data.id}/konfirmasi`, { token: r.body.token });
  assert.equal(konfirmasi.body.data.isAktif, true);
});

test('API key per kelompok: tanpa key 401, key salah 401, key benar 200, key dicabut 403', async () => {
  assert.equal((await api('GET', '/public/faskes')).status, 401);
  assert.equal((await api('GET', '/public/faskes', { key: 'ngawur' })).status, 401);
  const ok = await api('GET', '/public/faskes', { key: 'key-uji-123' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.kelompokPemanggil, 'kelompokuji');

  const admin = await masuk('admin@sigap.stei.fun', 'sandi-admin');
  const daftar = await api('GET', '/admin/api-keys', { token: admin });
  assert.ok(daftar.body.data.every((k) => k.hash === undefined), 'hash key tidak boleh dikirim');
  const entri = daftar.body.data.find((k) => k.kelompok === 'kelompokuji');
  assert.equal((await api('POST', `/admin/api-keys/${entri.id}/revoke`, { token: admin })).status, 200);
  assert.equal((await api('GET', '/public/faskes', { key: 'key-uji-123' })).status, 403);
  // kelompok lain tidak terpengaruh
  assert.equal((await api('GET', '/public/stok-summary', { key: 'key-lain-456' })).status, 200);
});

test('admin bisa membuat key baru yang langsung berfungsi', async () => {
  const admin = await masuk('admin@sigap.stei.fun', 'sandi-admin');
  const baru = await api('POST', '/admin/api-keys', { token: admin, body: { kelompok: 'matchabaobei' } });
  assert.equal(baru.status, 201);
  assert.match(baru.body.key, /^sgp_/);
  assert.equal((await api('GET', '/public/hazard-alerts', { key: baru.body.key })).status, 200);
});

test('rute aman: faskes tidak dikenal 404, faskes valid mengembalikan dua opsi', async () => {
  assert.equal((await api('POST', '/rute-aman/hitung', { body: { faskesId: 'tidak-ada' } })).status, 404);
  const r = await api('POST', '/rute-aman/hitung', { body: { faskesId: 'faskes_1' } });
  assert.equal(r.status, 200);
  assert.ok(r.body.data.opsiRute.tercepat && r.body.data.opsiRute.teraman);
});

test('JSON rusak dijawab 400, endpoint tak dikenal 404', async () => {
  const res = await fetch(`${base}/stok/lapor`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{rusak' });
  assert.equal(res.status, 400);
  assert.equal((await api('GET', '/tidak-ada')).status, 404);
});

test('pesanan: warga memesan, obat keras ditolak 422, hanya mitra pengelola yang memproses', async () => {
  const warga = await masuk('indah@sigap.itb.ac.id');
  const keras = await api('POST', '/pesanan', { token: warga, body: { faskesId: 'faskes_1', obatId: 'obat_2', jumlah: 1 } });
  assert.equal(keras.status, 422);
  const lebih = await api('POST', '/pesanan', { token: warga, body: { faskesId: 'faskes_1', obatId: 'obat_1', jumlah: 9 } });
  assert.equal(lebih.status, 400);
  const ok = await api('POST', '/pesanan', { token: warga, body: { faskesId: 'faskes_1', obatId: 'obat_1', jumlah: 2 } });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.data.totalHarga, 36000);

  const wargaUbah = await api('PATCH', `/pesanan/${ok.body.data.id}/status`, { token: warga, body: { status: 'Siap diambil' } });
  assert.equal(wargaUbah.status, 403);
  const mitra = await masuk('belva@sigap.itb.ac.id');
  const loncat = await api('PATCH', `/pesanan/${ok.body.data.id}/status`, { token: mitra, body: { status: 'Selesai' } });
  assert.equal(loncat.status, 409);
  const proses = await api('PATCH', `/pesanan/${ok.body.data.id}/status`, { token: mitra, body: { status: 'Sedang disiapkan' } });
  assert.equal(proses.status, 200);
  const daftarMitra = await api('GET', '/pesanan', { token: mitra });
  assert.equal(daftarMitra.body.data.length, 1);
});
