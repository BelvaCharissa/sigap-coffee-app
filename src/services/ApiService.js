/**
 * ApiService — satu-satunya pintu aplikasi SIGAP ke jaringan.
 *
 * Tiga tujuan:
 *  1. Microservice SIGAP sendiri di STB (EXPO_PUBLIC_API_URL, default https://coffee.stei.fun/api)
 *     — header Authorization: Bearer <JWT> untuk aksi yang butuh login.
 *  2. Layanan integrasi SIGAP di luar STB (EXPO_PUBLIC_INTEGRATION_URL) yang menggabungkan
 *     API kelompok KKB (ciciclaypot) dan NusaJalur (matchabaobei).
 *  3. Cadangan bila layanan integrasi mati: proksi /peer di core, lalu API publik KKB langsung.
 *
 * Ketahanan: timeout per panggilan (AbortController), 1x retry untuk GET saat jaringan putus,
 * 5xx atau 429 (menghormati Retry-After), cache respons terakhir di AsyncStorage, dan pesan galat
 * yang bisa dibaca pengguna. Tidak ada data karangan: bila semua sumber gagal dan cache kosong,
 * hasilnya daftar kosong dengan sumber 'Offline'.
 *
 * Tidak ada API key kelompok lain di aplikasi: key NusaJalur disimpan di server (layanan integrasi / core).
 */
import { ambilCache, simpanCache } from '../shared/penyimpanan';
import { normalisasiAcara, normalisasiJalur } from '../shared/integrasi';

const rapikan = (url) => (url || '').trim().replace(/\/+$/, '');

let apiUrl = rapikan(process.env.EXPO_PUBLIC_API_URL) || 'https://coffee.stei.fun/api';
let integrasiUrl = rapikan(process.env.EXPO_PUBLIC_INTEGRATION_URL);
const kkbUrl = rapikan(process.env.EXPO_PUBLIC_KKB_URL) || 'https://ciciclaypot.stei.fun/api';

let authToken = null;
let saatSesiBerakhir = null;

export class ApiError extends Error {
  constructor(code, message, status = 0, detail = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

const tunda = (ms) => new Promise((r) => setTimeout(r, ms));

function galatDariRespons(status, body, retryAfter) {
  const pesanServer = body && typeof body.message === 'string' ? body.message : null;
  if (status === 401) return new ApiError(body?.code || 'TIDAK_TEROTENTIKASI', pesanServer || 'Sesi berakhir. Silakan masuk lagi.', 401);
  if (status === 403) return new ApiError(body?.code || 'DILARANG', pesanServer || 'Kamu tidak punya akses untuk aksi ini.', 403);
  if (status === 429) {
    const detik = Number(retryAfter) || null;
    return new ApiError(body?.code || 'TERLALU_SERING', pesanServer || `Terlalu banyak permintaan. Coba lagi${detik ? ` dalam ${detik} detik` : ' sebentar lagi'}.`, 429, { retryAfter: detik });
  }
  if (status >= 500) return new ApiError('SERVER_BERMASALAH', `Server sedang bermasalah (HTTP ${status}). Coba lagi nanti.`, status);
  return new ApiError(body?.code || 'PERMINTAAN_DITOLAK', pesanServer || `Permintaan ditolak (HTTP ${status}).`, status, { fields: body?.fields });
}

/**
 * Panggilan HTTP dengan timeout & retry. Mengembalikan body JSON bila 2xx, selain itu melempar ApiError.
 */
export async function request(url, { method = 'GET', body, headers = {}, auth = true, timeoutMs = 6000, retry } = {}) {
  const sisaRetry = retry ?? (method === 'GET' ? 1 : 0);
  for (let percobaan = 0; ; percobaan += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    try {
      res = await fetch(url, {
        method,
        headers: {
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(auth && authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      if (percobaan < sisaRetry) {
        await tunda(600);
        continue;
      }
      throw err?.name === 'AbortError'
        ? new ApiError('TIMEOUT', `Server tidak menjawab dalam ${Math.round(timeoutMs / 1000)} detik.`)
        : new ApiError('OFFLINE', 'Tidak bisa terhubung ke server. Cek koneksi internetmu.');
    }
    clearTimeout(timer);

    let json = null;
    try {
      json = await res.json();
    } catch (_) {
      json = null;
    }
    if (res.ok) return json;

    const bisaUlang = res.status >= 500 || res.status === 429;
    if (bisaUlang && percobaan < sisaRetry) {
      const ra = Number(res.headers?.get?.('Retry-After'));
      await tunda(res.status === 429 && ra > 0 ? Math.min(ra, 2) * 1000 : 600);
      continue;
    }
    const galat = galatDariRespons(res.status, json, res.headers?.get?.('Retry-After'));
    if (res.status === 401 && auth && authToken && saatSesiBerakhir) saatSesiBerakhir();
    throw galat;
  }
}

/**
 * Ambil data; bila berhasil simpan ke cache, bila gagal pakai cache terakhir.
 * @returns {Promise<{data:any, sumber:'Online'|'Cache'|'Offline', cachedAt?:string, pesan?:string}>}
 */
export async function denganCache(kunci, ambil) {
  try {
    const data = await ambil();
    await simpanCache(kunci, data);
    return { data, sumber: 'Online' };
  } catch (err) {
    const cache = await ambilCache(kunci);
    if (cache) return { data: cache.data, sumber: 'Cache', cachedAt: cache.waktu, pesan: err.message };
    return { data: null, sumber: 'Offline', pesan: err.message };
  }
}

const api = (path) => `${apiUrl}${path}`;

export const ApiService = {
  // ------------------------------------------------------------ konfigurasi
  getBaseUrl: () => apiUrl,
  setBaseUrl: (url) => { if (rapikan(url)) apiUrl = rapikan(url); },
  getIntegrasiUrl: () => integrasiUrl,
  setIntegrasiUrl: (url) => { integrasiUrl = rapikan(url); },
  setAuthToken: (token) => { authToken = token || null; },
  getAuthToken: () => authToken,
  /** Dipanggil AuthContext supaya 401 dari server langsung mengeluarkan pengguna. */
  onSesiBerakhir: (cb) => { saatSesiBerakhir = cb; },

  // ------------------------------------------------------------ status
  async checkHealth() {
    try {
      const data = await request(api('/health'), { timeoutMs: 4000, retry: 0, auth: false });
      return { isLive: true, data };
    } catch (err) {
      return { isLive: false, pesan: err.message };
    }
  },

  // ------------------------------------------------------------ akun
  login: (email, password) => request(api('/auth/login'), { method: 'POST', body: { email, password }, auth: false }),
  register: (data) => request(api('/auth/register'), { method: 'POST', body: data, auth: false }),
  me: () => request(api('/auth/me')).then((j) => j.user),

  // ------------------------------------------------------------ data domain (dengan cache offline)
  faskes: () => denganCache('faskes', () => request(api('/faskes')).then((j) => j.data)),
  obat: () => denganCache('obat', () => request(api('/obat')).then((j) => j.data)),
  laporanStok: () => denganCache('laporan-stok', () => request(api('/stok')).then((j) => j.data)),
  bahaya: () => denganCache('bahaya', () => request(api('/kondisi-jalan/bahaya')).then((j) => j.data)),
  cuaca: (lat = -6.89, lng = 107.61) =>
    denganCache('cuaca', () => request(api(`/kondisi-jalan/cuaca?lat=${lat}&lng=${lng}`), { timeoutMs: 7000 }).then((j) => j.data)),
  kartuSiaga: () => denganCache('kartu-siaga', () => request(api('/kartu-siaga')).then((j) => j.data)),
  pesanan: () => denganCache('pesanan', () => request(api('/pesanan')).then((j) => j.data)),

  hitungRute: ({ faskesId, userLat, userLng }) =>
    request(api('/rute-aman/hitung'), { method: 'POST', body: { faskesId, userLat, userLng }, retry: 1 }).then((j) => j.data),

  // ------------------------------------------------------------ aksi (butuh login, tanpa cache)
  laporStok: (laporan) => request(api('/stok/lapor'), { method: 'POST', body: laporan }),
  laporBahaya: (data) => request(api('/kondisi-jalan/bahaya'), { method: 'POST', body: data }),
  konfirmasiBahaya: (id) => request(api(`/kondisi-jalan/bahaya/${encodeURIComponent(id)}/konfirmasi`), { method: 'POST', body: {} }),
  tambahFaskes: (data) => request(api('/faskes'), { method: 'POST', body: data }),
  buatPesanan: (data) => request(api('/pesanan'), { method: 'POST', body: data }),
  ubahStatusPesanan: (id, status) => request(api(`/pesanan/${encodeURIComponent(id)}/status`), { method: 'PATCH', body: { status } }),
  daftarKlaim: () => request(api('/klaim')).then((j) => j.data),
  ajukanKlaim: (faskesId) => request(api('/klaim'), { method: 'POST', body: { faskesId } }),
  putuskanKlaim: (id, setuju) => request(api(`/klaim/${encodeURIComponent(id)}/${setuju ? 'approve' : 'reject'}`), { method: 'POST', body: {} }),

  // ------------------------------------------------------------ integrasi kelompok lain
  /**
   * Siaga Acara Budaya: acara besar dari KKB (ciciclaypot) + faskes, stok, dan bahaya jalan SIGAP.
   * Urutan sumber: layanan integrasi (luar STB) -> proksi /peer/kkb di core -> API publik KKB langsung.
   * @returns {Promise<{acara:Array, sumber:string, lewat:string, cachedAt?:string, pesan?:string, sudahDiperkaya:boolean}>}
   */
  async siagaAcara({ minAttendance = 500 } = {}) {
    const coba = [];
    if (integrasiUrl) {
      coba.push(['layanan integrasi', async () => {
        const j = await request(`${integrasiUrl}/siaga-acara?min_attendance=${minAttendance}`, { timeoutMs: 9000, auth: false });
        const hulu = cekHulu(j.sumber?.kkb, 'KKB');
        return { acara: (j.items || []).map(normalisasiAcara), sudahDiperkaya: true, sumberHulu: j.sumber || null, cuacaHulu: j.cuaca || null, ...hulu };
      }]);
    }
    coba.push(['proksi SIGAP', async () => {
      const j = await request(api(`/peer/kkb?min_attendance=${minAttendance}`), { timeoutMs: 8000 });
      if (!j.success) throw new ApiError('HULU_OFFLINE', j.message || j.pesan || 'KKB tidak terjangkau dari server SIGAP.');
      return { acara: j.data.map(normalisasiAcara), sudahDiperkaya: false, statusHulu: j.status, cachedAtHulu: j.status === 'Cache' ? j.cachedAt : undefined };
    }]);
    coba.push(['API KKB langsung', async () => {
      const dari = new Date().toISOString().slice(0, 10);
      const sampai = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      const j = await request(`${kkbUrl}/events?from=${dari}&to=${sampai}&min_attendance=${minAttendance}`, { timeoutMs: 7000, auth: false });
      return { acara: (Array.isArray(j) ? j : j.items || []).map(normalisasiAcara), sudahDiperkaya: false };
    }]);
    return ambilBerurutan('siaga-acara', coba, 'acara');
  },

  /**
   * Jalan Sehat: rute jalan kaki budaya terukur dari NusaJalur (matchabaobei) + faskes & bahaya SIGAP.
   */
  async jelajahSehat({ minKcal, maxKcal } = {}) {
    const qs = new URLSearchParams();
    if (minKcal) qs.set('min_kcal', String(minKcal));
    if (maxKcal) qs.set('max_kcal', String(maxKcal));
    const q = qs.toString() ? `?${qs}` : '';
    const coba = [];
    if (integrasiUrl) {
      coba.push(['layanan integrasi', async () => {
        const j = await request(`${integrasiUrl}/jelajah-sehat${q}`, { timeoutMs: 9000, auth: false });
        const hulu = cekHulu(j.sumber?.nusajalur, 'NusaJalur');
        return { jalur: (j.items || []).map(normalisasiJalur), sudahDiperkaya: true, sumberHulu: j.sumber || null, cuacaHulu: j.cuaca || null, ...hulu };
      }]);
    }
    coba.push(['proksi SIGAP', async () => {
      const j = await request(api(`/peer/matchabaobei${q}`), { timeoutMs: 8000 });
      if (!j.success) throw new ApiError('HULU_OFFLINE', j.message || j.pesan || 'NusaJalur tidak terjangkau dari server SIGAP.');
      return { jalur: j.data.map(normalisasiJalur), sudahDiperkaya: false, statusHulu: j.status, cachedAtHulu: j.status === 'Cache' ? j.cachedAt : undefined };
    }]);
    return ambilBerurutan(`jelajah-sehat${q}`, coba, 'jalur');
  },
};

/** Coba sumber satu per satu; yang pertama berhasil disimpan ke cache. */
// Layanan integrasi bisa menjawab 200 walau API kelompok lain di belakangnya mati / belum diatur.
// Status hulu itu yang menentukan: Online & Cache dipakai, selain itu lanjut ke sumber berikutnya.
function cekHulu(info, nama) {
  const status = info?.status;
  if (status === 'Online') return { statusHulu: status };
  if (status === 'Cache') return { statusHulu: status, cachedAtHulu: info.cachedAt };
  throw new ApiError('HULU_OFFLINE', `${nama} ${status ? status.toLowerCase() : 'tidak terjangkau'}${info?.pesan ? `: ${info.pesan.split(' | ')[0]}` : ''}`);
}

async function ambilBerurutan(kunciCache, daftar, kunciData) {
  const gagal = [];
  for (const [lewat, ambil] of daftar) {
    try {
      const hasil = await ambil();
      const paket = { ...hasil, lewat };
      await simpanCache(kunciCache, paket);
      return { ...paket, sumber: hasil.statusHulu === 'Cache' ? 'Cache' : 'Online', cachedAt: hasil.cachedAtHulu };
    } catch (err) {
      gagal.push(`${lewat}: ${err.message}`);
    }
  }
  const cache = await ambilCache(kunciCache);
  const pesan = gagal.join(' · ');
  if (cache) return { ...cache.data, sumber: 'Cache', cachedAt: cache.waktu, pesan };
  return { [kunciData]: [], sudahDiperkaya: false, lewat: null, sumber: 'Offline', pesan };
}

export default ApiService;
