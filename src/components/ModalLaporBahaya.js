import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { JenisBahaya } from '../contexts/kondisi-jalan/domain/JenisBahaya';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { ApiService } from '../services/ApiService';
import { sinkronkan, LOKASI_PENGGUNA } from '../services/SinkronService';
import { validasiBahaya } from '../shared/validasi';
import { space, font } from '../theme/layout';
import { Sheet, Chips, Field, Button, ErrorNote } from './ui';
import { dialog } from './Dialog';

export default function ModalLaporBahaya({ visible, onClose, onSuccess }) {
  const { muatProfil } = useAuth();
  const [jenis, setJenis] = useState(JenisBahaya.BANJIR);
  const [lokasi, setLokasi] = useState('');
  const [tinggi, setTinggi] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [error, setError] = useState('');
  const [mengirim, setMengirim] = useState(false);

  const kirim = async () => {
    setError('');
    const salah = validasiBahaya({ lokasi, ketinggianAirCm: jenis === JenisBahaya.BANJIR ? tinggi : '' });
    if (salah) return setError(salah);
    setMengirim(true);
    try {
      const res = await ApiService.laporBahaya({
        jenis,
        lokasi: lokasi.trim(),
        // Aplikasi belum memakai GPS: laporan ditandai di titik asal pengguna (Dago).
        lat: LOKASI_PENGGUNA.lat,
        lng: LOKASI_PENGGUNA.lng,
        deskripsi: deskripsi.trim(),
        ketinggianAirCm: jenis === JenisBahaya.BANJIR && tinggi !== '' ? Number(tinggi) : null,
      });
      setLokasi(''); setTinggi(''); setDeskripsi('');
      await sinkronkan();
      muatProfil().catch(() => {});
      onSuccess?.();
      onClose();
      dialog.show('Laporan masuk', res.message || 'Makasih sudah mengingatkan yang lain.');
    } catch (err) {
      setError(err.code === 'OFFLINE' || err.code === 'TIMEOUT' ? `${err.message} Laporan belum terkirim, coba lagi.` : err.message);
    } finally {
      setMengirim(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Lapor kondisi jalan" subtitle="Biar yang lain bisa cari jalan lain">
      <ErrorNote message={error} />
      <View style={{ marginHorizontal: -space.xl, gap: space.sm }}>
        <Text style={[font.label, { marginHorizontal: space.xl }]}>Ada apa di jalan?</Text>
        <Chips options={Object.values(JenisBahaya).map((j) => ({ key: j, label: j }))} value={jenis} onChange={setJenis} />
      </View>
      <Field label="Lokasi" value={lokasi} onChangeText={setLokasi} placeholder="Misal: Jl. Dago dekat Cikapayang" />
      {jenis === JenisBahaya.BANJIR ? (
        <Field label="Kira-kira setinggi berapa cm?" value={tinggi} onChangeText={setTinggi} placeholder="30" keyboardType="numeric" />
      ) : null}
      <Field label="Cerita singkat (boleh kosong)" value={deskripsi} onChangeText={setDeskripsi} placeholder="Motor masih bisa lewat atau tidak?" multiline />
      <Text style={font.caption}>Laporan aktif setelah dibenarkan 2 orang (atau 1 mitra), dan hangus kalau 3 jam tidak ada kabar baru.</Text>
      <Button title="Kirim laporan" onPress={kirim} loading={mengirim} />
    </Sheet>
  );
}
