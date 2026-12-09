import { validasiLogin, validasiDaftar, validasiFaskes, validasiBahaya } from '../src/shared/validasi';

describe('validasi form', () => {
  test('login: email salah format dan sandi pendek ditolak', () => {
    expect(validasiLogin({ email: 'bukan-email', password: 'rahasia1' })).toMatch(/email/i);
    expect(validasiLogin({ email: 'a@b.id', password: '123' })).toMatch(/minimal 6/);
    expect(validasiLogin({ email: ' a@b.id ', password: 'rahasia1' })).toBeNull();
  });

  test('daftar: nama wajib dan dua sandi harus sama', () => {
    expect(validasiDaftar({ nama: '', email: 'a@b.id', password: 'rahasia1', ulangi: 'rahasia1' })).toMatch(/nama/i);
    expect(validasiDaftar({ nama: 'Indah', email: 'a@b.id', password: 'rahasia1', ulangi: 'rahasia2' })).toMatch(/belum sama/);
    expect(validasiDaftar({ nama: 'Indah', email: 'a@b.id', password: 'rahasia1', ulangi: 'rahasia1' })).toBeNull();
  });

  test('faskes: koordinat harus valid, koma desimal diterima', () => {
    expect(validasiFaskes({ nama: 'A', alamat: 'B', lat: '-6,89', lng: '107,61' })).toBeNull();
    expect(validasiFaskes({ nama: 'A', alamat: 'B', lat: '200', lng: '107' })).toMatch(/Koordinat/);
    expect(validasiFaskes({ nama: '', alamat: 'B', lat: '-6', lng: '107' })).toMatch(/wajib/);
  });

  test('bahaya: lokasi wajib, ketinggian air 0-300 cm', () => {
    expect(validasiBahaya({ lokasi: 'Jl', ketinggianAirCm: '' })).toMatch(/lokasi/i);
    expect(validasiBahaya({ lokasi: 'Jl. Dago', ketinggianAirCm: '999' })).toMatch(/300/);
    expect(validasiBahaya({ lokasi: 'Jl. Dago', ketinggianAirCm: '30' })).toBeNull();
  });
});
