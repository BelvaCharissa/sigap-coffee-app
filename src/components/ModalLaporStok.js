import React, { useState, useEffect } from 'react';
import { View, Text } from 'react-native';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { ketersediaanObatService } from '../contexts/ketersediaan-obat/application/KetersediaanObatService';
import { space, font } from '../theme/layout';
import { Sheet, Chips, Field, Button, ErrorNote } from './ui';
import { dialog } from './Dialog';

const STATUS = [
  { key: 'Ada', label: 'Masih ada' },
  { key: 'Habis', label: 'Habis' },
  { key: 'Tidak Yakin', label: 'Kurang yakin' },
];

export default function ModalLaporStok({ visible, onClose, faskes, obat, onSuccess }) {
  const { currentUser, tambahReputasi } = useAuth();
  const [status, setStatus] = useState('Ada');
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) { setStatus('Ada'); setCatatan(''); setError(''); }
  }, [visible]);

  const kirim = () => {
    try {
      ketersediaanObatService.laporkanStok({
        faskesId: faskes.id,
        obatId: obat.id,
        userId: currentUser.id,
        userName: currentUser.nama,
        role: currentUser.role,
        status,
        catatan,
      });
    } catch (err) {
      return setError('Kamu baru saja melaporkan obat ini. Coba lagi sejam lagi, ya.');
    }
    tambahReputasi(2);
    onSuccess?.();
    onClose();
    dialog.show('Makasih infonya!', `Status ${obat.nama} sudah diperbarui.`);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Kabari stok obat" subtitle={faskes?.nama}>
      <Text style={font.heading}>{obat?.nama}</Text>
      <ErrorNote message={error} />
      <Text style={font.caption}>Melapor sebagai {currentUser?.nama}. Warga bisa lapor obat yang sama sekali per jam.</Text>
      <View style={{ marginHorizontal: -space.xl, gap: space.sm }}>
        <Text style={[font.label, { marginHorizontal: space.xl }]}>Sekarang stoknya gimana?</Text>
        <Chips options={STATUS} value={status} onChange={setStatus} />
      </View>
      <Field label="Catatan (boleh kosong)" value={catatan} onChangeText={setCatatan} placeholder="Misal: tinggal sedikit" multiline />
      <Button title="Kirim laporan" onPress={kirim} />
    </Sheet>
  );
}
