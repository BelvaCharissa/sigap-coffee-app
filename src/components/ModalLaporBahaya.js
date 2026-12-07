import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { JenisBahaya } from '../contexts/kondisi-jalan/domain/JenisBahaya';
import { kondisiJalanService } from '../contexts/kondisi-jalan/application/KondisiJalanService';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { space, font } from '../theme/layout';
import { Sheet, Chips, Field, Button, ErrorNote } from './ui';
import { dialog } from './Dialog';

export default function ModalLaporBahaya({ visible, onClose, onSuccess }) {
  const { currentUser, tambahReputasi } = useAuth();
  const [jenis, setJenis] = useState(JenisBahaya.BANJIR);
  const [lokasi, setLokasi] = useState('');
  const [tinggi, setTinggi] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [error, setError] = useState('');

  const kirim = () => {
    setError('');
    if (!lokasi.trim()) return setError('Isi dulu nama jalan atau lokasinya.');
    try {
      kondisiJalanService.laporkanBahaya({
        jenis,
        lokasiNama: lokasi.trim(),
        latitude: -6.895,
        longitude: 107.61,
        deskripsi,
        ketinggianAirCm: jenis === JenisBahaya.BANJIR ? tinggi : null,
        user: currentUser,
      });
    } catch (err) {
      return setError(err.message);
    }
    tambahReputasi(3);
    setLokasi(''); setTinggi(''); setDeskripsi('');
    onSuccess?.();
    onClose();
    dialog.show('Laporan masuk', 'Makasih sudah mengingatkan yang lain.');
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
      <Button title="Kirim laporan" onPress={kirim} />
    </Sheet>
  );
}
