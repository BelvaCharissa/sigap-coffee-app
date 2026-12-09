/**
 * Validasi form (dipakai layar Masuk, Daftar, dan form laporan). Fungsi murni, diuji dengan Jest.
 * Mengembalikan pesan galat pertama dalam bahasa sehari-hari, atau null bila valid.
 */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validasiLogin({ email, password }) {
  if (!EMAIL_RE.test((email || '').trim())) return 'Cek lagi emailnya, formatnya belum pas.';
  if (!password || password.length < 6) return 'Kata sandi minimal 6 karakter.';
  return null;
}

export function validasiDaftar({ nama, email, password, ulangi }) {
  if (!nama || nama.trim().length < 2) return 'Namamu belum diisi.';
  const login = validasiLogin({ email, password });
  if (login) return login;
  if (password !== ulangi) return 'Dua kata sandinya belum sama.';
  return null;
}

export function validasiFaskes({ nama, alamat, lat, lng }) {
  if (!nama || !nama.trim() || !alamat || !alamat.trim()) return 'Nama dan alamat wajib diisi.';
  const la = Number(String(lat).replace(',', '.'));
  const lo = Number(String(lng).replace(',', '.'));
  if (!Number.isFinite(la) || la < -90 || la > 90 || !Number.isFinite(lo) || lo < -180 || lo > 180) {
    return 'Koordinat belum valid. Contoh: -6.8915 dan 107.6107.';
  }
  return null;
}

export function validasiBahaya({ lokasi, ketinggianAirCm }) {
  if (!lokasi || lokasi.trim().length < 3) return 'Tulis lokasinya, misal nama jalan atau patokan.';
  if (ketinggianAirCm !== '' && ketinggianAirCm != null) {
    const n = Number(ketinggianAirCm);
    if (!Number.isFinite(n) || n < 0 || n > 300) return 'Ketinggian air harus angka 0 sampai 300 cm.';
  }
  return null;
}
