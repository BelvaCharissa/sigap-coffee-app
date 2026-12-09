'use strict';
/**
 * Fungsi penilaian MURNI (tanpa I/O) — mudah diuji unit.
 * Prinsip: faktor yang datanya tidak tersedia TIDAK ditebak; dicatat di `alasan`
 * dan hasil ditandai `lengkap:false`.
 */

const BATAS_HUJAN_MM = 5;
const BATAS_PANAS_C = 30;

const adaStok = (v) => typeof v === 'string' && v.trim().toLowerCase() === 'ada';
const fmtKm = (x) => `${Math.round(x * 100) / 100} km`;

function levelAcara(skor) {
  if (skor >= 75) return 'Siap';
  if (skor >= 50) return 'Waspada';
  return 'Rawan';
}

/**
 * Kesiapan kesehatan di sekitar acara budaya.
 * @param {object} p
 * @param {{setting?:string, expected_attendance?:number}} p.acara
 * @param {Array<{jarakKm:number, jenis?:string, stokParacetamol?:string|null, stokOralit?:string|null}>|null} p.faskesTerdekat  null = data tidak tersedia
 * @param {boolean} [p.stokTersedia=true]  apakah data stok-summary berhasil diambil
 * @param {Array|null} p.bahaya   null = data tidak tersedia
 * @param {{isCuacaEkstrem?:boolean, curahHujanMm?:number, suhu?:number}|null} p.cuaca  null = tidak tersedia
 * @returns {{skor:number, level:'Siap'|'Waspada'|'Rawan', alasan:string[], lengkap:boolean}}
 */
function hitungKesiapanAcara({ acara = {}, faskesTerdekat = null, stokTersedia = true, bahaya = null, cuaca = null } = {}) {
  let skor = 100;
  const alasan = [];
  let lengkap = true;

  // 1. Jarak faskes
  if (faskesTerdekat === null) {
    lengkap = false;
    alasan.push('Data faskes SIGAP tidak tersedia; jarak faskes belum diperhitungkan');
  } else if (faskesTerdekat.length === 0) {
    skor -= 35;
    alasan.push('Tidak ada faskes terdaftar di sekitar lokasi acara');
  } else {
    const d = faskesTerdekat[0].jarakKm;
    if (d > 5) {
      skor -= 35;
      alasan.push(`Faskes terdekat sangat jauh (${fmtKm(d)})`);
    } else if (d > 2) {
      skor -= 20;
      alasan.push(`Faskes terdekat berjarak ${fmtKm(d)} (> 2 km)`);
    }
  }

  // 2. Stok obat di faskes terdekat
  if (faskesTerdekat && faskesTerdekat.length) {
    if (!stokTersedia) {
      lengkap = false;
      alasan.push('Data stok obat SIGAP tidak tersedia; ketersediaan paracetamol belum diperhitungkan');
    } else {
      const apotek = faskesTerdekat.filter((f) => /apotek/i.test(f.jenis || ''));
      const kandidat = apotek.length ? apotek : faskesTerdekat;
      if (!kandidat.some((f) => adaStok(f.stokParacetamol))) {
        skor -= 20;
        alasan.push(
          apotek.length
            ? 'Tidak ada apotek terdekat dengan stok paracetamol berstatus "Ada"'
            : 'Tidak ada apotek di antara faskes terdekat, dan tidak ada yang melaporkan paracetamol "Ada"'
        );
      }
      if (!faskesTerdekat.some((f) => adaStok(f.stokOralit))) {
        skor -= 5;
        alasan.push('Tidak ada faskes terdekat dengan stok oralit berstatus "Ada"');
      }
    }
  }

  // 3. Bahaya aktif di sekitar
  if (bahaya === null) {
    lengkap = false;
    alasan.push('Data laporan bahaya SIGAP tidak tersedia; belum diperhitungkan');
  } else if (bahaya.length > 0) {
    skor -= Math.min(30, 15 * bahaya.length);
    alasan.push(`${bahaya.length} laporan bahaya aktif dalam radius 1,5 km`);
  }

  // 4. Cuaca (hanya relevan untuk acara outdoor)
  const outdoor = String(acara.setting || '').toLowerCase() === 'outdoor';
  if (cuaca === null) {
    if (outdoor) {
      lengkap = false;
      alasan.push('Data cuaca tidak tersedia; risiko cuaca untuk acara outdoor belum diperhitungkan');
    }
  } else if (outdoor) {
    if (cuaca.isCuacaEkstrem) {
      skor -= 20;
      alasan.push('Acara outdoor saat cuaca ekstrem');
    } else if (Number(cuaca.curahHujanMm) > BATAS_HUJAN_MM) {
      skor -= 15;
      alasan.push(`Acara outdoor saat hujan lebat (${cuaca.curahHujanMm} mm)`);
    } else if (Number(cuaca.suhu) >= 32) {
      skor -= 5;
      alasan.push(`Acara outdoor saat suhu panas (${cuaca.suhu}°C) — risiko dehidrasi`);
    }
  }

  // 5. Jumlah pengunjung
  const hadir = Number(acara.expected_attendance) || 0;
  if (hadir > 10000) {
    skor -= 15;
    alasan.push(`Perkiraan pengunjung sangat besar (${hadir} orang)`);
  } else if (hadir > 3000) {
    skor -= 10;
    alasan.push(`Perkiraan pengunjung besar (${hadir} orang)`);
  }

  skor = Math.max(0, Math.min(100, skor));
  let level = levelAcara(skor);
  if (!lengkap) {
    // Data parsial: kesiapan tidak bisa dipastikan "Siap".
    if (level === 'Siap') level = 'Waspada';
    alasan.unshift('Data sumber belum lengkap — skor hanya dari faktor yang datanya tersedia, kesiapan belum dapat dipastikan');
  } else if (skor === 100) {
    alasan.unshift('Tidak ada faktor risiko terdeteksi dari data yang tersedia');
  }
  return { skor, level, alasan, lengkap };
}

const URUTAN = ['Aman dijalani', 'Hati-hati', 'Tunda dulu'];
const naik = (cur, ke) => (URUTAN.indexOf(ke) > URUTAN.indexOf(cur) ? ke : cur);

/**
 * Rekomendasi untuk satu jalur jalan sehat (dianggap kegiatan outdoor).
 * @param {object} p
 * @param {{est_kcal?:number, difficulty?:string, distance_km?:number}} p.jalur
 * @param {{jarakKm:number}|null|undefined} p.faskesTerdekat  undefined = data faskes tidak tersedia; null = tidak ada faskes/waypoint
 * @param {Array|null} p.bahaya  null = tidak tersedia
 * @param {object|null} p.cuaca  null = tidak tersedia
 * @returns {{level:'Aman dijalani'|'Hati-hati'|'Tunda dulu', alasan:string[], bawaan:string[], lengkap:boolean}}
 */
function hitungRekomendasiJalur({ jalur = {}, faskesTerdekat, bahaya = null, cuaca = null } = {}) {
  let level = 'Aman dijalani';
  const alasan = [];
  const bawaan = ['Air minum'];
  let lengkap = true;

  const kcal = Number(jalur.est_kcal) || 0;
  const suhu = cuaca ? Number(cuaca.suhu) : NaN;
  const hujan = cuaca ? Number(cuaca.curahHujanMm) || 0 : 0;

  if (cuaca === null) {
    lengkap = false;
    alasan.push('Data cuaca tidak tersedia; cek kondisi cuaca sendiri sebelum berangkat');
  } else {
    if (cuaca.isCuacaEkstrem) {
      level = naik(level, 'Tunda dulu');
      alasan.push('Cuaca ekstrem terdeteksi');
    } else if (hujan > BATAS_HUJAN_MM) {
      level = naik(level, 'Tunda dulu');
      alasan.push(`Hujan lebat (${hujan} mm)`);
    } else if (hujan > 0) {
      level = naik(level, 'Hati-hati');
      alasan.push(`Hujan ringan (${hujan} mm) — jalur bisa licin`);
    }
    if (suhu >= BATAS_PANAS_C) {
      level = naik(level, 'Hati-hati');
      alasan.push(`Suhu panas (${suhu}°C) — risiko dehidrasi`);
    }
  }

  if (bahaya === null) {
    lengkap = false;
    alasan.push('Data laporan bahaya SIGAP atau titik jalur tidak tersedia; bahaya sekitar jalur belum diperhitungkan');
  } else if (bahaya.length > 0) {
    level = naik(level, 'Hati-hati');
    alasan.push(`${bahaya.length} laporan bahaya aktif dalam 500 m dari titik jalur`);
  }

  if (faskesTerdekat === undefined) {
    lengkap = false;
    alasan.push('Data faskes SIGAP tidak tersedia; jarak faskes belum diperhitungkan');
  } else if (faskesTerdekat === null) {
    lengkap = false;
    alasan.push('Titik awal jalur atau faskes terdekat tidak diketahui; jarak faskes belum diperhitungkan');
  } else if (faskesTerdekat.jarakKm > 2) {
    level = naik(level, 'Hati-hati');
    alasan.push(`Faskes terdekat dari titik awal berjarak ${fmtKm(faskesTerdekat.jarakKm)} (> 2 km)`);
  }

  if (/sulit|berat|hard|tinggi/i.test(String(jalur.difficulty || ''))) {
    level = naik(level, 'Hati-hati');
    alasan.push(`Tingkat kesulitan jalur: ${jalur.difficulty}`);
  }

  if (kcal > 250 || suhu >= BATAS_PANAS_C) bawaan.push('Oralit');
  if (suhu >= BATAS_PANAS_C) bawaan.push('Topi/pelindung matahari');
  if (hujan > 0) bawaan.push('Payung/jas hujan');

  if (!lengkap) {
    // Data parsial: tidak bisa menyatakan "Aman dijalani" dengan yakin.
    level = naik(level, 'Hati-hati');
    alasan.unshift('Data sumber belum lengkap — rekomendasi hanya dari faktor yang datanya tersedia');
  }
  if (!alasan.length) alasan.push('Tidak ada faktor risiko terdeteksi dari data yang tersedia');
  return { level, alasan, bawaan, lengkap };
}

module.exports = { hitungKesiapanAcara, hitungRekomendasiJalur, levelAcara };
