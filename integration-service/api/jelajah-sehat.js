'use strict';
/**
 * GET /api/jelajah-sehat?min_kcal=&max_kcal=
 * "Jalan Sehat Siaga": jalur jalan sehat & titik UMKM (API NusaJalur) + faskes, bahaya & cuaca (API SIGAP).
 */
const { handler } = require('../lib/respond');
const { keSumber, gabungSumber } = require('../lib/http');
const { terdekat, haversineKm, bulat } = require('../lib/geo');
const { hitungRekomendasiJalur } = require('../lib/skor');
const nusajalur = require('../lib/nusajalur');
const sigap = require('../lib/sigap');

const RADIUS_BAHAYA_KM = 0.5;

function angkaOpsional(v) {
  if (v === null || v === '') return { ok: true, value: undefined };
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? { ok: true, value: n } : { ok: false };
}

module.exports = handler(async (req, res, q) => {
  const min = angkaOpsional(q.get('min_kcal'));
  const max = angkaOpsional(q.get('max_kcal'));
  if (!min.ok || !max.ok) {
    return { __status: 400, berhasil: false, pesan: 'Parameter min_kcal/max_kcal harus angka >= 0.' };
  }
  if (min.value !== undefined && max.value !== undefined && min.value > max.value) {
    return { __status: 400, berhasil: false, pesan: 'min_kcal tidak boleh lebih besar dari max_kcal.' };
  }

  const [trails, dest, faskes, hazard, cuaca] = await Promise.all([
    nusajalur.getTrails({ minKcal: min.value, maxKcal: max.value }),
    nusajalur.getDestinations(), // sekali, pusat Bandung radius 15 km
    sigap.getFaskes(),
    sigap.getHazards(),
    sigap.getCuaca(),
  ]);

  const sumber = {
    nusajalur: gabungSumber({ measuredTrails: keSumber(trails), destinationsNearby: keSumber(dest) }),
    sigap: gabungSumber({ faskes: keSumber(faskes), hazardAlerts: keSumber(hazard), cuaca: keSumber(cuaca) }),
  };

  // Kelompokkan titik (waypoint) per trail_id
  const perJalur = new Map();
  for (const d of dest.data || []) {
    const k = String(d.trail_id);
    if (!perJalur.has(k)) perJalur.set(k, []);
    perJalur.get(k).push({
      waypointId: d.waypoint_id,
      nama: d.name,
      kategori: d.category ?? null,
      lat: d.lat,
      lon: d.lon,
      umkmNama: d.umkm_name ?? null,
      promo: d.promo_teaser ?? null,
    });
  }
  const bahayaAktif = hazard.data ? hazard.data.filter((h) => h && h.isAktif !== false) : null;

  const items = (trails.data || []).map((t) => {
    const waypoints = dest.data ? perJalur.get(String(t.trail_id)) || [] : null;
    const awal = waypoints && waypoints.length ? waypoints[0] : null;

    // undefined = data faskes tidak tersedia; null = titik awal tidak diketahui / tidak ada faskes
    let faskesTerdekat;
    if (faskes.data) {
      const hit = awal ? terdekat(faskes.data, awal.lat, awal.lon, 1)[0] : null;
      faskesTerdekat = hit
        ? {
            id: hit.item.id,
            nama: hit.item.nama,
            jenis: hit.item.jenis,
            alamat: hit.item.alamat,
            telepon: hit.item.telepon ?? null,
            jarakKm: bulat(hit.jarakKm),
          }
        : null;
    }

    let bahayaSekitar = null;
    if (bahayaAktif && waypoints && waypoints.length) {
      bahayaSekitar = [];
      for (const h of bahayaAktif) {
        let dMin = Infinity;
        let dekatTitik = null;
        for (const w of waypoints) {
          const d = haversineKm(w.lat, w.lon, h.lat, h.lng);
          if (Number.isFinite(d) && d < dMin) {
            dMin = d;
            dekatTitik = w.nama;
          }
        }
        if (dMin <= RADIUS_BAHAYA_KM) {
          bahayaSekitar.push({
            id: h.id,
            jenis: h.jenis,
            lokasi: h.lokasi,
            deskripsi: h.deskripsi,
            dekatTitik,
            jarakM: Math.round(dMin * 1000),
          });
        }
      }
      bahayaSekitar.sort((a, b) => a.jarakM - b.jarakM);
    }

    const rekomendasi = hitungRekomendasiJalur({
      jalur: t,
      faskesTerdekat: faskesTerdekat === undefined ? undefined : faskesTerdekat,
      bahaya: bahayaSekitar,
      cuaca: cuaca.data,
    });

    return {
      jalur: {
        id: t.trail_id,
        judul: t.title,
        tema: t.theme ?? null,
        deskripsi: t.description ?? null,
        kota: t.city ?? null,
        kodeWilayah: t.district_code ?? null,
        jarakKm: t.distance_km ?? null,
        estDurasiMenit: t.est_duration_min ?? null,
        estLangkah: t.est_steps ?? null,
        estKcal: t.est_kcal ?? null,
        kesulitan: t.difficulty ?? null,
        targetKesehatan: t.target_health_metric ?? null,
      },
      waypoints,
      faskesTerdekat: faskesTerdekat === undefined ? null : faskesTerdekat,
      bahayaSekitar,
      rekomendasi,
    };
  });

  let pesan;
  if (!trails.data) {
    pesan =
      trails.status === 'Belum diatur'
        ? 'Kunci API NusaJalur (MATCHA_API_KEY) belum diatur, sehingga daftar jalur belum bisa ditampilkan.'
        : 'Data jalur dari NusaJalur tidak tersedia saat ini dan belum ada cache. Coba lagi beberapa saat lagi.';
  } else if (!items.length) pesan = 'Tidak ada jalur yang cocok dengan filter kalori ini.';
  else if (sumber.sigap.status !== 'Online' || sumber.nusajalur.status !== 'Online')
    pesan = 'Sebagian data sumber tidak tersedia; bagian tersebut bernilai null dan rekomendasi ditandai lengkap:false.';

  return {
    berhasil: true,
    layanan: 'Jalan Sehat Siaga',
    waktu: new Date().toISOString(),
    parameter: { min_kcal: min.value ?? null, max_kcal: max.value ?? null },
    sumber,
    cuaca: cuaca.data,
    jumlah: items.length,
    items,
    ...(pesan ? { pesan } : {}),
  };
});
