import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiService, request, denganCache, ApiError } from '../src/services/ApiService';

const jsonRes = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  headers: { get: (k) => headers[k] ?? null },
});

beforeEach(async () => {
  global.fetch = jest.fn();
  ApiService.setAuthToken(null);
  ApiService.setIntegrasiUrl('');
  await AsyncStorage.clear();
});

describe('request()', () => {
  test('mengirim header Authorization Bearer bila sudah login', async () => {
    ApiService.setAuthToken('jwt-uji');
    fetch.mockResolvedValueOnce(jsonRes(200, { ok: true }));
    await request('https://x/api/auth/me');
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer jwt-uji');
  });

  test('GET diulang sekali saat server 503, lalu berhasil', async () => {
    fetch.mockResolvedValueOnce(jsonRes(503, {})).mockResolvedValueOnce(jsonRes(200, { data: [1] }));
    await expect(request('https://x/api/faskes')).resolves.toEqual({ data: [1] });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test('POST tidak diulang dan pesan galat server diteruskan (429)', async () => {
    fetch.mockResolvedValue(jsonRes(429, { code: 'BATAS_LAPORAN', message: 'Kamu sudah melaporkan obat ini.' }, { 'Retry-After': '3600' }));
    await expect(request('https://x/api/stok/lapor', { method: 'POST', body: {} })).rejects.toMatchObject({ status: 429, code: 'BATAS_LAPORAN', message: 'Kamu sudah melaporkan obat ini.' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('jaringan putus menjadi ApiError OFFLINE yang ramah', async () => {
    fetch.mockRejectedValue(new TypeError('Network request failed'));
    await expect(request('https://x/api/faskes', { retry: 0 })).rejects.toMatchObject({ code: 'OFFLINE' });
  });

  test('timeout (AbortController) menjadi ApiError TIMEOUT', async () => {
    fetch.mockImplementation((url, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }));
    await expect(request('https://x/api/faskes', { timeoutMs: 20, retry: 0 })).rejects.toMatchObject({ code: 'TIMEOUT' });
  });

  test('401 saat login memanggil penanganan sesi berakhir', async () => {
    const keluar = jest.fn();
    ApiService.onSesiBerakhir(keluar);
    ApiService.setAuthToken('token-kedaluwarsa');
    fetch.mockResolvedValue(jsonRes(401, { message: 'Sesi berakhir' }));
    await expect(request('https://x/api/pesanan')).rejects.toBeInstanceOf(ApiError);
    expect(keluar).toHaveBeenCalledTimes(1);
  });
});

describe('cache offline', () => {
  test('sukses disimpan, gagal berikutnya memakai cache dengan label waktunya', async () => {
    const pertama = await denganCache('uji', async () => ['data']);
    expect(pertama.sumber).toBe('Online');
    const kedua = await denganCache('uji', async () => { throw new ApiError('OFFLINE', 'putus'); });
    expect(kedua).toMatchObject({ sumber: 'Cache', data: ['data'] });
    expect(kedua.cachedAt).toBeTruthy();
  });

  test('tanpa cache hasilnya Offline dengan data null (bukan data karangan)', async () => {
    const r = await denganCache('kosong', async () => { throw new ApiError('OFFLINE', 'putus'); });
    expect(r).toMatchObject({ sumber: 'Offline', data: null });
  });
});

describe('integrasi kelompok lain', () => {
  test('layanan integrasi & proksi mati -> jatuh ke API publik KKB langsung', async () => {
    ApiService.setIntegrasiUrl('https://integrasi.example/api');
    fetch.mockImplementation(async (url) => {
      if (url.startsWith('https://integrasi.example')) throw new TypeError('Network request failed');
      if (url.includes('/peer/kkb')) return jsonRes(200, { success: false, status: 'Offline', data: [] });
      if (url.includes('ciciclaypot.stei.fun/api/events')) {
        return jsonRes(200, { items: [{ id: 'e1', name: 'Festival Angklung', start_date: '2026-12-11', location: { lat: -6.89, lon: 107.65 } }] });
      }
      throw new Error('tak terduga ' + url);
    });
    const r = await ApiService.siagaAcara();
    expect(r.lewat).toBe('API KKB langsung');
    expect(r.sumber).toBe('Online');
    expect(r.acara[0].nama).toBe('Festival Angklung');
  });

  test('layanan integrasi menjawab 200 tapi NusaJalur di belakangnya mati -> tidak dianggap Online', async () => {
    ApiService.setIntegrasiUrl('https://integrasi.example/api');
    fetch.mockImplementation(async (url) => {
      if (url.startsWith('https://integrasi.example')) {
        return jsonRes(200, { berhasil: true, sumber: { nusajalur: { status: 'Offline', pesan: 'HTTP 530' } }, items: [] });
      }
      return jsonRes(200, { success: false, status: 'Offline', pesan: 'NusaJalur tidak menjawab', data: [] });
    });
    const r = await ApiService.jelajahSehat();
    expect(r.sumber).toBe('Offline');
    expect(r.pesan).toMatch(/NusaJalur offline/);
  });

  test('semua sumber mati dan belum ada cache -> daftar kosong, sumber Offline', async () => {
    fetch.mockRejectedValue(new TypeError('Network request failed'));
    const r = await ApiService.jelajahSehat();
    expect(r.jalur).toEqual([]);
    expect(r.sumber).toBe('Offline');
    expect(r.pesan).toMatch(/proksi SIGAP/);
  });
});
