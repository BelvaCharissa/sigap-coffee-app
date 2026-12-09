import React, { useState, useEffect } from 'react';
import { View, Text } from 'react-native';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { ApiService } from '../services/ApiService';
import { sinkronkan } from '../services/SinkronService';
import { space, font } from '../theme/layout';
import { Sheet, Chips, Field, Button, ErrorNote } from './ui';
import { dialog } from './Dialog';

const STATUS = [
  { key: 'Ada', label: 'Masih ada' },
  { key: 'Habis', label: 'Habis' },
  { key: 'Tidak Yakin', label: 'Kurang yakin' },
];

export default function ModalLaporStok({ visible, onClose, faskes, obat, onSuccess }) {
  const { currentUser, muatProfil } = useAuth();
  const [status, setStatus] = useState('Ada');
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState('');
  const [mengirim, setMengirim] = useState(false);

  useEffect(() => {
    if (visible) { setStatus('Ada'); setCatatan(''); setError(''); }
  }, [visible]);

  const kirim = async () => {
    setError('');
    setMengirim(true);
    try {
      const res = await ApiService.laporStok({ faskesId: faskes.id, obatId: obat.id, status, catatan: catatan.trim() });
      await sinkronkan();
      muatProfil().catch(() => {});
      onSuccess?.();
      onClose();
      dialog.show('Makasih infonya!', `Status ${obat.nama} sekarang: ${res.statusTerbaru?.status ?? status}.`);
    } catch (err) {
      // 429 = invariant 1 laporan per obat per faskes per jam, pesannya dari server
      setError(err.code === 'OFFLINE' || err.code === 'TIMEOUT' ? `${err.message} Laporan belum terkirim.` : err.message);
    } finally {
      setMengirim(false);
    }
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
      <Button title="Kirim laporan" onPress={kirim} loading={mengirim} />
    </Sheet>
  );
}
