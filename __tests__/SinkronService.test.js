import { renderHook, act } from '@testing-library/react-native';
import { petakanFaskes, petakanBahaya, petakanObat, useSinkron } from '../src/services/SinkronService';
import { eventBus } from '../src/shared/EventBus';
import { StatusBahaya } from '../src/contexts/kondisi-jalan/domain/JenisBahaya';

describe('pemetaan data API ke domain aplikasi', () => {
  test('faskes: lat/lng/pemilikId dipetakan dan jarak dari Dago dihitung', () => {
    const f = petakanFaskes({ id: 'faskes_1', nama: 'Apotek', jenis: 'Apotek', alamat: 'Dago', lat: -6.8924, lng: 107.6105, pemilikId: 'usr_mitra_1', isClaimed: true });
    expect(f).toMatchObject({ latitude: -6.8924, longitude: 107.6105, ownerUserId: 'usr_mitra_1', isClaimed: true });
    expect(f.jarakKm).toBeLessThan(0.5);
  });

  test('bahaya: isAktif dari server menentukan status', () => {
    const b = petakanBahaya({ id: 'h', jenis: 'Banjir', lokasi: 'Pasteur', lat: -6.9, lng: 107.59, isAktif: true, jumlahKonfirmasi: 3, konfirmasiOleh: [], waktuLapor: new Date().toISOString() });
    expect(b).toMatchObject({ lokasiNama: 'Pasteur', status: StatusBahaya.AKTIF });
  });

  test('obat: field backend (indikasi/satuan) dipetakan', () => {
    expect(petakanObat({ id: 'obat_1', nama: 'Paracetamol', indikasi: 'Demam', satuan: 'Botol' })).toMatchObject({ deskripsi: 'Demam', bentuk: 'Botol', keluhanTerkait: [] });
  });
});

describe('useSinkron', () => {
  test('layar yang sudah terbuka ikut berubah saat status sinkron berubah', async () => {
    const { result } = await renderHook(() => useSinkron());
    await act(async () => {
      eventBus.publish('DataDisinkronkan', { sumber: 'Cache', waktu: '2026-12-09T10:00:00Z', pesan: 'putus', memuat: false });
    });
    expect(result.current).toMatchObject({ sumber: 'Cache', pesan: 'putus', memuat: false });
  });
});
