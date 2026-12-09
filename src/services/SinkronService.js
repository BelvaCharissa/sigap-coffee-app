/**
 * Sinkronisasi data SIGAP dari microservice ke layanan domain di aplikasi.
 *
 * Layar membaca dari layanan domain (direktoriFaskesService, ketersediaanObatService, ...),
 * jadi tetap cepat dan bisa dipakai offline. SinkronService mengisi layanan itu dari API:
 * Online -> data server, Cache -> salinan terakhir di HP (dengan waktunya),
 * Offline tanpa cache -> data bawaan aplikasi (diberi label jelas di layar).
 */
import { useEffect, useState, useCallback } from 'react';
import { ApiService } from './ApiService';
import { direktoriFaskesService } from '../contexts/direktori-faskes/application/DirektoriFaskesService';
import { ketersediaanObatService } from '../contexts/ketersediaan-obat/application/KetersediaanObatService';
import { kondisiJalanService } from '../contexts/kondisi-jalan/application/KondisiJalanService';
import { pesananService } from '../contexts/ketersediaan-obat/application/PesananService';
import { StatusBahaya } from '../contexts/kondisi-jalan/domain/JenisBahaya';
import { eventBus } from '../shared/EventBus';

// Titik asal default pengguna (Dago, Bandung) untuk menghitung jarak; aplikasi belum memakai GPS.
export const LOKASI_PENGGUNA = { lat: -6.8915, lng: 107.6107 };

function jarakKm(aLat, aLng, bLat, bLng) {
  const rad = (d) => (d * Math.PI) / 180;
  const h = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Bentuk faskes API (lat/lng/pemilikId) -> bentuk domain aplikasi (latitude/longitude/ownerUserId). */
export function petakanFaskes(f) {
  return {
    id: f.id,
    nama: f.nama,
    jenis: f.jenis,
    alamat: f.alamat,
    latitude: Number(f.lat),
    longitude: Number(f.lng),
    telepon: f.telepon,
    jamBuka: f.jamBuka,
    sumberData: f.sumberData,
    isClaimed: !!f.isClaimed,
    ownerUserId: f.pemilikId ?? null,
    jarakKm: Math.round(jarakKm(LOKASI_PENGGUNA.lat, LOKASI_PENGGUNA.lng, Number(f.lat), Number(f.lng)) * 10) / 10,
  };
}

export function petakanObat(o) {
  return {
    ...o,
    deskripsi: o.deskripsi ?? o.indikasi ?? '',
    bentuk: o.bentuk ?? o.satuan ?? '',
    keluhanTerkait: o.keluhanTerkait ?? [],
  };
}

export function petakanBahaya(b) {
  return {
    id: b.id,
    jenis: b.jenis,
    lokasiNama: b.lokasi,
    latitude: Number(b.lat),
    longitude: Number(b.lng),
    deskripsi: b.deskripsi,
    ketinggianAirCm: b.ketinggianAirCm ?? null,
    status: b.isAktif ? StatusBahaya.AKTIF : StatusBahaya.MENUNGGU_KONFIRMASI,
    pelaporRole: b.pelaporRole || (b.isAktif && b.jumlahKonfirmasi < 2 ? 'Mitra' : 'Warga'),
    jumlahKonfirmasi: b.jumlahKonfirmasi,
    konfirmasiOleh: [...(b.konfirmasiOleh || [])],
    createdAt: b.waktuLapor,
    updatedAt: b.konfirmasiTerakhir || b.waktuLapor,
  };
}

let status = { sumber: 'Bawaan', waktu: null, pesan: null, memuat: false };

function setStatus(baru) {
  status = { ...status, ...baru };
  eventBus.publish('DataDisinkronkan', status);
}

/** Tarik semua data domain dari API. Aman dipanggil berkali-kali (pull-to-refresh). */
export async function sinkronkan({ denganPesanan = !!ApiService.getAuthToken() } = {}) {
  setStatus({ memuat: true });
  const [faskes, obat, laporan, bahaya, cuaca, pesanan] = await Promise.all([
    ApiService.faskes(),
    ApiService.obat(),
    ApiService.laporanStok(),
    ApiService.bahaya(),
    ApiService.cuaca(LOKASI_PENGGUNA.lat, LOKASI_PENGGUNA.lng),
    denganPesanan ? ApiService.pesanan() : Promise.resolve({ data: [], sumber: 'Online' }),
  ]);

  try {
    if (faskes.data?.length) direktoriFaskesService.gantiSemua(faskes.data.map(petakanFaskes));
    if (obat.data?.length) ketersediaanObatService.gantiKatalog(obat.data.map(petakanObat));
    if (laporan.data) ketersediaanObatService.gantiLaporan(laporan.data);
    if (bahaya.data) kondisiJalanService.gantiBahaya(bahaya.data.map(petakanBahaya));
    if (cuaca.data) kondisiJalanService.setCuacaSnapshot({ ...cuaca.data, sumber: cuaca.sumber });
    if (pesanan.data) pesananService.gantiSemua(pesanan.data);
  } catch (err) {
    // Data rusak dari server tidak boleh membuat aplikasi crash; data lama tetap dipakai.
    console.warn('[Sinkron] data tidak bisa dipetakan:', err.message);
  }

  const semua = [faskes, obat, laporan, bahaya];
  const sumber = semua.every((r) => r.sumber === 'Online')
    ? 'Online'
    : semua.some((r) => r.sumber === 'Cache')
      ? 'Cache'
      : semua.some((r) => r.sumber === 'Online') ? 'Sebagian' : 'Bawaan';
  const cachedAt = semua.map((r) => r.cachedAt).filter(Boolean).sort()[0] || null;
  setStatus({
    memuat: false,
    sumber,
    waktu: sumber === 'Online' ? new Date().toISOString() : cachedAt,
    pesan: semua.find((r) => r.pesan)?.pesan || null,
  });
  return status;
}

export const getStatusSinkron = () => status;

/**
 * Hook untuk layar: memberi versi data (berubah tiap sinkron selesai) dan fungsi muat ulang.
 */
export function useSinkron() {
  const [st, setSt] = useState(status);
  // EventBus mengirim { type, payload, ... }; status sinkron ada di payload.
  useEffect(() => eventBus.subscribe('DataDisinkronkan', (e) => setSt({ ...(e?.payload ?? e) })), []);
  const muatUlang = useCallback(() => sinkronkan(), []);
  return { ...st, muatUlang };
}
