'use strict';
/**
 * GET /api/siaga-acara?from=YYYY-MM-DD&to=YYYY-MM-DD&min_attendance=500
 * "Siaga Acara Budaya": acara budaya (API KKB) + faskes, stok obat, bahaya & cuaca (API SIGAP).
 */
const { handler } = require('../lib/respond');
const { keSumber, gabungSumber } = require('../lib/http');
const { terdekat, haversineKm, bulat } = require('../lib/geo');
const { hitungKesiapanAcara } = require('../lib/skor');
const kkb = require('../lib/kkb');
const sigap = require('../lib/sigap');

const RADIUS_BAHAYA_KM = 1.5;
const TGL = /^\d{4}-\d{2}-\d{2}$/;

function tanggalJakarta(offsetHari = 0) {
  const d = new Date(Date.now() + offsetHari * 86400000);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }); // YYYY-MM-DD
}

function validTanggal(s) {
  return TGL.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));
}

module.exports = handler(async (req, res, q) => {
  const from = q.get('from') || tanggalJakarta(0);
  const to = q.get('to') || tanggalJakarta(30);
  const minRaw = q.get('min_attendance');
  const minAttendance = minRaw === null || minRaw === '' ? 500 : Number(minRaw);

  if (!validTanggal(from) || !validTanggal(to)) {
    return { __status: 400, berhasil: false, pesan: 'Parameter from/to harus berformat YYYY-MM-DD.' };
  }
  if (from > to) {
    return { __status: 400, berhasil: false, pesan: 'Parameter from tidak boleh setelah to.' };
  }
  if (!Number.isInteger(minAttendance) || minAttendance < 0) {
    return { __status: 400, berhasil: false, pesan: 'Parameter min_attendance harus bilangan bulat >= 0.' };
  }

  const [ev, faskes, stok, hazard, cuaca] = await Promise.all([
    kkb.getEvents({ from, to, minAttendance }),
    sigap.getFaskes(),
    sigap.getStokSummary(),
    sigap.getHazards(),
    sigap.getCuaca(),
  ]);

  const sumber = {
    kkb: keSumber(ev),
    sigap: gabungSumber({
      faskes: keSumber(faskes),
      stokSummary: keSumber(stok),
      hazardAlerts: keSumber(hazard),
      cuaca: keSumber(cuaca),
    }),
  };

  const stokMap = new Map((stok.data || []).map((s) => [String(s.faskesId), s]));
  const bahayaAktif = hazard.data ? hazard.data.filter((h) => h && h.isAktif !== false) : null;

  const items = (ev.data || []).map((e) => {
    const lat = e.location ? e.location.lat : null;
    const lon = e.location ? e.location.lon : null;

    let faskesTerdekat = null;
    if (faskes.data) {
      faskesTerdekat = terdekat(faskes.data, lat, lon, 3).map(({ item: f, jarakKm }) => {
        const s = stok.data ? stokMap.get(String(f.id)) : undefined;
        return {
          id: f.id,
          nama: f.nama,
          jenis: f.jenis,
          alamat: f.alamat,
          telepon: f.telepon ?? null,
          jamBuka: f.jamBuka ?? null,
          isVerified: f.isVerified ?? null,
          lat: f.lat,
          lng: f.lng,
          jarakKm: bulat(jarakKm),
          // null = data stok tidak tersedia (sumber gagal / faskes tidak ada di ringkasan stok)
          stokParacetamol: s ? s.stokParacetamol ?? null : null,
          kesegaranParacetamol: s ? s.kesegaranParacetamol ?? null : null,
          stokOralit: s ? s.stokOralit ?? null : null,
        };
      });
    }

    let bahayaSekitar = null;
    if (bahayaAktif) {
      bahayaSekitar = bahayaAktif
        .map((h) => ({ h, d: haversineKm(lat, lon, h.lat, h.lng) }))
        .filter((x) => Number.isFinite(x.d) && x.d <= RADIUS_BAHAYA_KM)
        .sort((a, b) => a.d - b.d)
        .map(({ h, d }) => ({
          id: h.id,
          jenis: h.jenis,
          lokasi: h.lokasi,
          deskripsi: h.deskripsi,
          jumlahKonfirmasi: h.jumlahKonfirmasi ?? null,
          waktuLapor: h.waktuLapor ?? null,
          jarakKm: bulat(d),
        }));
    }

    const kesiapan = hitungKesiapanAcara({
      acara: e,
      faskesTerdekat,
      stokTersedia: !!stok.data,
      bahaya: bahayaSekitar,
      cuaca: cuaca.data,
    });

    return {
      acara: {
        id: e.id,
        nama: e.name,
        deskripsi: e.description ?? null,
        mulai: e.start_date,
        selesai: e.end_date,
        lokasiTeks: e.location_text ?? null,
        lat,
        lon,
        setting: e.setting ?? null,
        perkiraanPengunjung: e.expected_attendance ?? null,
        tanggalPasti: e.date_confirmed ?? null,
        sumberUrl: e.source_url ?? null,
        gambarUrl: e.image_url ?? null,
      },
      faskesTerdekat,
      bahayaSekitar,
      kesiapan,
    };
  });

  let pesan;
  if (!ev.data) pesan = 'Data acara dari KKB tidak tersedia saat ini dan belum ada cache. Coba lagi beberapa saat lagi.';
  else if (!items.length) pesan = 'Tidak ada acara pada rentang tanggal & batas pengunjung ini.';
  else if (sumber.sigap.status !== 'Online')
    pesan = 'Sebagian data SIGAP (faskes/stok/bahaya/cuaca) tidak tersedia; bagian tersebut bernilai null dan skor ditandai lengkap:false.';

  return {
    berhasil: true,
    layanan: 'Siaga Acara Budaya',
    waktu: new Date().toISOString(),
    parameter: { from, to, min_attendance: minAttendance },
    sumber,
    cuaca: cuaca.data,
    jumlah: items.length,
    items,
    ...(pesan ? { pesan } : {}),
  };
});
