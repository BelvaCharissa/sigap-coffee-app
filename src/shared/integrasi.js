/**
 * Data dari kelompok lain dalam satu bentuk yang dipakai layar Jelajah.
 *
 * Sumber bisa berupa:
 *  - respons layanan integrasi (sudah diperkaya: faskesTerdekat, bahayaSekitar, kesiapan/rekomendasi),
 *  - respons proksi /peer di core SIGAP, atau
 *  - respons mentah API KKB / NusaJalur.
 * Bila data belum diperkaya, aplikasi memperkayanya sendiri memakai data SIGAP yang sudah
 * tersinkron di HP, dengan fungsi skor yang SAMA dengan layanan integrasi (integration-service/lib/skor.js).
 */
import skor from '../../integration-service/lib/skor';
import geo from '../../integration-service/lib/geo';

const { hitungKesiapanAcara, hitungRekomendasiJalur } = skor;
const { haversineKm, terdekat, bulat } = geo;

/** Satu acara KKB, dari bentuk apa pun, menjadi bentuk aplikasi. */
export function normalisasiAcara(x) {
  const ev = x?.acara ?? x ?? {};
  return {
    id: String(ev.id ?? ''),
    nama: ev.nama ?? ev.name ?? 'Acara budaya',
    deskripsi: ev.deskripsi ?? ev.description ?? '',
    tanggal: ev.mulai ?? ev.tanggal ?? ev.start_date ?? null,
    tanggalSelesai: ev.selesai ?? ev.tanggalSelesai ?? ev.end_date ?? null,
    setting: ev.setting ?? null,
    lokasi: ev.lokasiTeks ?? ev.lokasi ?? ev.location_text ?? '',
    latitude: ev.lat ?? ev.latitude ?? ev.location?.lat ?? null,
    longitude: ev.lon ?? ev.longitude ?? ev.location?.lon ?? null,
    estimasiPengunjung: ev.perkiraanPengunjung ?? ev.estimasiPengunjung ?? ev.expected_attendance ?? null,
    faskesTerdekat: x?.faskesTerdekat ?? null,
    bahayaSekitar: x?.bahayaSekitar ?? null,
    kesiapan: x?.kesiapan ?? null,
  };
}

/** Satu jalur NusaJalur menjadi bentuk aplikasi. */
export function normalisasiJalur(x) {
  const j = x?.jalur ?? x ?? {};
  return {
    id: String(j.id ?? j.trail_id ?? ''),
    judul: j.judul ?? j.title ?? 'Jalur jalan kaki',
    tema: j.tema ?? j.theme ?? '',
    deskripsi: j.deskripsi ?? j.description ?? '',
    kota: j.kota ?? j.city ?? '',
    jarakKm: j.jarakKm ?? j.distance_km ?? null,
    durasiMenit: j.estDurasiMenit ?? j.est_duration_min ?? null,
    langkah: j.estLangkah ?? j.est_steps ?? null,
    kkal: j.estKcal ?? j.est_kcal ?? null,
    kesulitan: j.kesulitan ?? j.difficulty ?? '',
    jumlahTitik: x?.waypoints?.length ?? j.waypoints_count ?? null,
    titik: x?.waypoints ?? null,
    faskesTerdekat: x?.faskesTerdekat ?? null,
    bahayaSekitar: x?.bahayaSekitar ?? null,
    rekomendasi: x?.rekomendasi ?? null,
  };
}

/**
 * Perkaya acara memakai data SIGAP di HP (dipakai bila layanan integrasi tidak terjangkau).
 * @param {object} acara hasil normalisasiAcara
 * @param {{faskes:Array, statusStok:(faskesId:string, obatId:string)=>string, bahaya:Array|null, cuaca:object|null}} sigap
 */
export function perkayaAcara(acara, { faskes, statusStok, bahaya, cuaca }) {
  if (acara.kesiapan) return acara;
  const adaKoordinat = Number.isFinite(Number(acara.latitude)) && Number.isFinite(Number(acara.longitude));
  const faskesTerdekat = adaKoordinat && faskes?.length
    ? terdekat(faskes, acara.latitude, acara.longitude, 3, (f) => [f.latitude, f.longitude]).map(({ item, jarakKm }) => ({
        id: item.id,
        nama: item.nama,
        jenis: item.jenis,
        alamat: item.alamat,
        telepon: item.telepon,
        jarakKm: bulat(jarakKm),
        stokParacetamol: statusStok(item.id, 'obat_1'),
        stokOralit: statusStok(item.id, 'obat_3'),
      }))
    : null;
  const bahayaSekitar = adaKoordinat && bahaya
    ? bahaya
        .map((b) => ({ id: b.id, jenis: b.jenis, lokasi: b.lokasiNama, jarakKm: bulat(haversineKm(acara.latitude, acara.longitude, b.latitude, b.longitude)) }))
        .filter((b) => b.jarakKm <= 1.5)
    : null;
  const kesiapan = hitungKesiapanAcara({
    acara: { setting: acara.setting, expected_attendance: acara.estimasiPengunjung },
    faskesTerdekat,
    stokTersedia: true,
    bahaya: bahayaSekitar,
    cuaca,
  });
  return { ...acara, faskesTerdekat, bahayaSekitar, kesiapan };
}

/** Rekomendasi untuk jalur yang belum diperkaya (tanpa titik koordinat dari NusaJalur). */
export function perkayaJalur(jalur, { cuaca }) {
  if (jalur.rekomendasi) return jalur;
  const rekomendasi = hitungRekomendasiJalur({
    jalur: { est_kcal: jalur.kkal, difficulty: jalur.kesulitan, distance_km: jalur.jarakKm },
    faskesTerdekat: null,
    bahaya: null,
    cuaca,
  });
  return { ...jalur, rekomendasi };
}

export const warnaLevel = (level) =>
  ({ Siap: 'green', 'Aman dijalani': 'green', Waspada: 'amber', 'Hati-hati': 'amber', Rawan: 'red', 'Tunda dulu': 'red' }[level] || 'gray');
