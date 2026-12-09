import { normalisasiAcara, normalisasiJalur, perkayaAcara, perkayaJalur, warnaLevel } from '../src/shared/integrasi';

const acaraKkb = {
  id: 'evt_demo05', name: 'Pasar Kuliner Sunda Cihapit', description: 'Lapak colenak',
  start_date: '2026-12-09', end_date: '2026-12-11', location: { lat: -6.908, lon: 107.626 },
  location_text: 'Pasar Cihapit', setting: 'outdoor', expected_attendance: 1500,
};

describe('normalisasi data kelompok lain', () => {
  test('acara mentah KKB dan acara dari layanan integrasi jadi bentuk yang sama', () => {
    const mentah = normalisasiAcara(acaraKkb);
    const dariLayanan = normalisasiAcara({
      acara: { id: 'evt_demo05', nama: 'Pasar Kuliner Sunda Cihapit', mulai: '2026-12-09', lokasiTeks: 'Pasar Cihapit', lat: -6.908, lon: 107.626, setting: 'outdoor', perkiraanPengunjung: 1500 },
      kesiapan: { skor: 80, level: 'Siap', alasan: [], lengkap: true },
    });
    expect(mentah).toMatchObject({ nama: 'Pasar Kuliner Sunda Cihapit', latitude: -6.908, longitude: 107.626, estimasiPengunjung: 1500 });
    expect(dariLayanan).toMatchObject({ nama: mentah.nama, latitude: mentah.latitude, lokasi: 'Pasar Cihapit' });
    expect(dariLayanan.kesiapan.level).toBe('Siap');
  });

  test('jalur NusaJalur mentah dinormalisasi', () => {
    const j = normalisasiJalur({ trail_id: 't1', title: 'Braga', est_steps: 2800, est_kcal: 120, est_duration_min: 35, distance_km: 2.1, waypoints_count: 5 });
    expect(j).toMatchObject({ id: 't1', judul: 'Braga', langkah: 2800, kkal: 120, durasiMenit: 35, jumlahTitik: 5 });
  });
});

describe('pengayaan lokal (saat layanan integrasi mati)', () => {
  const faskes = [
    { id: 'f1', nama: 'Apotek Dekat', jenis: 'Apotek', latitude: -6.909, longitude: 107.627 },
    { id: 'f2', nama: 'RS Jauh', jenis: 'Rumah Sakit', latitude: -6.95, longitude: 107.7 },
  ];
  const stok = { f1_obat_1: 'Ada', f1_obat_3: 'Ada' };
  const sigap = { faskes, statusStok: (f, o) => stok[`${f}_${o}`] || 'Tidak Yakin', bahaya: [], cuaca: { curahHujanMm: 0, suhu: 25 } };

  test('faskes terdekat diurutkan dan diberi status stok dari laporan SIGAP', () => {
    const a = perkayaAcara(normalisasiAcara(acaraKkb), sigap);
    expect(a.faskesTerdekat[0]).toMatchObject({ id: 'f1', stokParacetamol: 'Ada' });
    expect(a.faskesTerdekat[0].jarakKm).toBeLessThan(0.3);
    expect(a.kesiapan.level).toBe('Siap');
  });

  test('genangan dekat acara outdoor saat hujan lebat menurunkan kesiapan', () => {
    const banjir = [{ id: 'b1', jenis: 'Banjir', lokasiNama: 'Cihapit', latitude: -6.9085, longitude: 107.6265 }];
    const a = perkayaAcara(normalisasiAcara(acaraKkb), { ...sigap, bahaya: banjir, cuaca: { curahHujanMm: 12, suhu: 23 } });
    expect(a.bahayaSekitar).toHaveLength(1);
    expect(a.kesiapan.skor).toBeLessThan(75);
    expect(a.kesiapan.alasan.join(' ')).toMatch(/hujan lebat/);
  });

  test('jalur tanpa data titik tidak pernah dinyatakan "Aman dijalani"', () => {
    const j = perkayaJalur(normalisasiJalur({ trail_id: 't1', est_kcal: 300 }), { cuaca: { curahHujanMm: 0, suhu: 26 } });
    expect(j.rekomendasi.level).not.toBe('Aman dijalani');
    expect(j.rekomendasi.bawaan).toContain('Oralit');
  });

  test('warna level', () => {
    expect(warnaLevel('Rawan')).toBe('red');
    expect(warnaLevel('Tidak dikenal')).toBe('gray');
  });
});
