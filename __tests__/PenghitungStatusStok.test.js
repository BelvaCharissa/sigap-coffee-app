import { PenghitungStatusStok } from '../src/contexts/ketersediaan-obat/domain/PenghitungStatusStok';
import { StatusStok, Kesegaran } from '../src/contexts/ketersediaan-obat/domain/StatusStok';

const jamLalu = (j) => new Date(Date.now() - j * 3600 * 1000).toISOString();

describe('PenghitungStatusStok (invariant core domain)', () => {
  test('tanpa laporan: status Tidak Yakin dengan skor 0', () => {
    const r = PenghitungStatusStok.hitungStatus([]);
    expect(r.status).toBe(StatusStok.TIDAK_YAKIN);
    expect(r.skorKepercayaan).toBe(0);
  });

  test('laporan mitra terverifikasi mengalahkan warga yang lebih baru', () => {
    const r = PenghitungStatusStok.hitungStatus([
      { status: 'Habis', role: 'Warga', isVerifiedMitra: false, timestamp: jamLalu(1) },
      { status: 'Ada', role: 'Mitra', isVerifiedMitra: true, timestamp: jamLalu(3) },
    ]);
    expect(r.status).toBe('Ada');
    expect(r.reportedByRole).toBe('Mitra');
    expect(r.skorKepercayaan).toBe(98);
  });

  test('mitra dari faskes lain (isVerifiedMitra=false) tidak dianggap terverifikasi', () => {
    const r = PenghitungStatusStok.hitungStatus([
      { status: 'Habis', role: 'Warga', timestamp: jamLalu(1), isVerifiedMitra: false },
      { status: 'Ada', role: 'Mitra', isVerifiedMitra: false, timestamp: jamLalu(3) },
    ]);
    expect(r.status).toBe('Habis');
  });

  test('laporan warga > 72 jam menjadi kedaluwarsa dan Tidak Yakin', () => {
    const r = PenghitungStatusStok.hitungStatus([{ status: 'Ada', role: 'Warga', timestamp: jamLalu(80) }]);
    expect(r.kesegaran).toBe(Kesegaran.KEDALUWARSA);
    expect(r.status).toBe(StatusStok.TIDAK_YAKIN);
  });

  test('laporan bertentangan dalam 24 jam ditandai konflik', () => {
    const r = PenghitungStatusStok.hitungStatus([
      { status: 'Ada', role: 'Warga', timestamp: jamLalu(1) },
      { status: 'Habis', role: 'Warga', timestamp: jamLalu(2) },
    ]);
    expect(r.hasConflict).toBe(true);
    expect(r.status).toBe('Ada');
  });
});
