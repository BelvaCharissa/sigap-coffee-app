import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { JenisFaskes, SumberData } from '../contexts/direktori-faskes/domain/JenisFaskes';
import { direktoriFaskesService } from '../contexts/direktori-faskes/application/DirektoriFaskesService';
import { space, font } from '../theme/layout';
import { Sheet, Chips, Field, Button, ErrorNote } from './ui';
import { dialog } from './Dialog';

const KOSONG = { nama: '', jenis: JenisFaskes.APOTEK, alamat: '', jamBuka: '', telepon: '' };

export default function ModalTambahFaskes({ visible, onClose, onSuccess }) {
  const [form, setForm] = useState(KOSONG);
  const [error, setError] = useState('');
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const simpan = () => {
    setError('');
    if (!form.nama.trim() || !form.alamat.trim()) return setError('Nama dan alamat wajib diisi.');
    try {
      direktoriFaskesService.tambahFaskes({
        ...form,
        jamBuka: form.jamBuka || '08:00 - 21:00',
        latitude: -6.894,
        longitude: 107.611,
        sumberData: SumberData.MANUAL,
        isClaimed: false,
        ownerUserId: null,
        jarakKm: 1.0,
      });
    } catch (err) {
      return setError(err.message);
    }
    setForm(KOSONG);
    onSuccess?.();
    onClose();
    dialog.show('Tersimpan', 'Tempat baru sudah masuk daftar.');
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Tambah tempat">
      <ErrorNote message={error} />
      <View style={{ marginHorizontal: -space.xl, gap: space.sm }}>
        <Text style={[font.label, { marginHorizontal: space.xl }]}>Jenis</Text>
        <Chips options={Object.values(JenisFaskes).map((j) => ({ key: j, label: j }))} value={form.jenis} onChange={set('jenis')} />
      </View>
      <Field label="Nama" value={form.nama} onChangeText={set('nama')} placeholder="Misal: Apotek Berkah" />
      <Field label="Alamat" value={form.alamat} onChangeText={set('alamat')} placeholder="Nama jalan dan nomor" />
      <Field label="Jam buka" value={form.jamBuka} onChangeText={set('jamBuka')} placeholder="08:00 - 21:00" />
      <Field label="Telepon" value={form.telepon} onChangeText={set('telepon')} placeholder="022-xxxxxxx" keyboardType="phone-pad" />
      <Button title="Simpan" onPress={simpan} />
    </Sheet>
  );
}
