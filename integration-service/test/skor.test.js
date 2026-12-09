'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { hitungKesiapanAcara, hitungRekomendasiJalur } = require('../lib/skor');

const faskesBaik = [
  { jarakKm: 0.5, jenis: 'Apotek', stokParacetamol: 'Ada', stokOralit: 'Ada' },
  { jarakKm: 1.0, jenis: 'Puskesmas', stokParacetamol: 'Habis', stokOralit: 'Ada' },
];
const cuacaCerah = { suhu: 26, curahHujanMm: 0, isCuacaEkstrem: false };

test('acara: semua baik -> skor 100, Siap, lengkap', () => {
  const r = hitungKesiapanAcara({
    acara: { setting: 'outdoor', expected_attendance: 800 },
    faskesTerdekat: faskesBaik,
    bahaya: [],
    cuaca: cuacaCerah,
  });
  assert.equal(r.skor, 100);
  assert.equal(r.level, 'Siap');
  assert.equal(r.lengkap, true);
});

test('acara: faskes jauh, tanpa paracetamol, bahaya, hujan, ramai -> Rawan', () => {
  const r = hitungKesiapanAcara({
    acara: { setting: 'outdoor', expected_attendance: 5000 },
    faskesTerdekat: [{ jarakKm: 3.1, jenis: 'Apotek', stokParacetamol: 'Habis', stokOralit: 'Tidak Yakin' }],
    bahaya: [{ id: 1 }, { id: 2 }, { id: 3 }],
    cuaca: { suhu: 24, curahHujanMm: 12, isCuacaEkstrem: false },
  });
  // 100 -20 (jarak) -20 (paracetamol) -5 (oralit) -30 (bahaya, dibatasi) -15 (hujan) -10 (ramai) = 0
  assert.equal(r.skor, 0);
  assert.equal(r.level, 'Rawan');
  assert.ok(r.alasan.length >= 5);
});

test('acara indoor: cuaca ekstrem tidak dihukum', () => {
  const r = hitungKesiapanAcara({
    acara: { setting: 'indoor', expected_attendance: 600 },
    faskesTerdekat: faskesBaik,
    bahaya: [],
    cuaca: { suhu: 25, curahHujanMm: 40, isCuacaEkstrem: true },
  });
  assert.equal(r.skor, 100);
});

test('acara outdoor + cuaca ekstrem -> -20, Waspada bila ditambah faktor lain', () => {
  const r = hitungKesiapanAcara({
    acara: { setting: 'outdoor', expected_attendance: 4000 },
    faskesTerdekat: faskesBaik,
    bahaya: [],
    cuaca: { suhu: 25, curahHujanMm: 0, isCuacaEkstrem: true },
  });
  assert.equal(r.skor, 70);
  assert.equal(r.level, 'Waspada');
});

test('acara: data SIGAP tidak tersedia -> tidak ditebak, lengkap:false', () => {
  const r = hitungKesiapanAcara({
    acara: { setting: 'outdoor', expected_attendance: 800 },
    faskesTerdekat: null,
    bahaya: null,
    cuaca: null,
  });
  assert.equal(r.lengkap, false);
  assert.equal(r.skor, 100);
  assert.equal(r.level, 'Waspada'); // data parsial tidak boleh 'Siap'
  assert.ok(r.alasan.some((a) => /tidak tersedia/.test(a)));
});

test('acara: stok tidak tersedia -> tidak dihukum karena paracetamol', () => {
  const r = hitungKesiapanAcara({
    acara: { setting: 'indoor', expected_attendance: 800 },
    faskesTerdekat: [{ jarakKm: 0.4, jenis: 'Apotek', stokParacetamol: null, stokOralit: null }],
    stokTersedia: false,
    bahaya: [],
    cuaca: cuacaCerah,
  });
  assert.equal(r.skor, 100);
  assert.equal(r.level, 'Waspada');
  assert.equal(r.lengkap, false);
});

test('jalur: cerah, dekat faskes -> Aman dijalani, bawa air minum', () => {
  const r = hitungRekomendasiJalur({
    jalur: { est_kcal: 150, difficulty: 'mudah' },
    faskesTerdekat: { jarakKm: 0.8 },
    bahaya: [],
    cuaca: cuacaCerah,
  });
  assert.equal(r.level, 'Aman dijalani');
  assert.deepEqual(r.bawaan, ['Air minum']);
  assert.equal(r.lengkap, true);
});

test('jalur: hujan > 5 mm -> Tunda dulu', () => {
  const r = hitungRekomendasiJalur({
    jalur: { est_kcal: 100 },
    faskesTerdekat: { jarakKm: 0.8 },
    bahaya: [],
    cuaca: { suhu: 24, curahHujanMm: 8, isCuacaEkstrem: false },
  });
  assert.equal(r.level, 'Tunda dulu');
  assert.ok(r.bawaan.includes('Payung/jas hujan'));
});

test('jalur: cuaca ekstrem -> Tunda dulu', () => {
  const r = hitungRekomendasiJalur({ jalur: {}, faskesTerdekat: { jarakKm: 1 }, bahaya: [], cuaca: { suhu: 25, curahHujanMm: 0, isCuacaEkstrem: true } });
  assert.equal(r.level, 'Tunda dulu');
});

test('jalur: kcal > 250 -> bawa Oralit; bahaya sekitar -> Hati-hati', () => {
  const r = hitungRekomendasiJalur({
    jalur: { est_kcal: 320 },
    faskesTerdekat: { jarakKm: 0.5 },
    bahaya: [{ id: 'h1' }],
    cuaca: cuacaCerah,
  });
  assert.equal(r.level, 'Hati-hati');
  assert.ok(r.bawaan.includes('Oralit'));
});

test('jalur: panas -> Oralit & topi, Hati-hati', () => {
  const r = hitungRekomendasiJalur({ jalur: { est_kcal: 100 }, faskesTerdekat: { jarakKm: 0.5 }, bahaya: [], cuaca: { suhu: 33, curahHujanMm: 0 } });
  assert.equal(r.level, 'Hati-hati');
  assert.ok(r.bawaan.includes('Oralit'));
  assert.ok(r.bawaan.includes('Topi/pelindung matahari'));
});

test('jalur: data tidak tersedia -> lengkap:false, tidak dikarang', () => {
  const r = hitungRekomendasiJalur({ jalur: { est_kcal: 100 }, faskesTerdekat: undefined, bahaya: null, cuaca: null });
  assert.equal(r.lengkap, false);
  assert.equal(r.level, 'Hati-hati');
  assert.equal(r.alasan.length, 4); // 1 catatan data parsial + 3 faktor tak tersedia
});
