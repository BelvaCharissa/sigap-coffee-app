import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { JenisFaskes } from '../contexts/direktori-faskes/domain/JenisFaskes';
import { ApiService } from '../services/ApiService';
import { sinkronkan, LOKASI_PENGGUNA } from '../services/SinkronService';
import { validasiFaskes } from '../shared/validasi';
import { space, font } from '../theme/layout';
import { Sheet, Chips, Field, Button, ErrorNote } from './ui';
import { dialog } from './Dialog';

const KOSONG = {
  nama: '', jenis: JenisFaskes.APOTEK, alamat: '', jamBuka: '', telepon: '',
  lat: String(LOKASI_PENGGUNA.lat), lng: String(LOKASI_PENGGUNA.lng),
};

export default function ModalTambahFaskes({ visible, onClose, onSuccess }) {
  const [form, setForm] = useState(KOSONG);
  const [error, setError] = useState('');
  const [mengirim, setMengirim] = useState(false);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const simpan = async () => {
    setError('');
    const salah = validasiFaskes(form);
    if (salah) return setError(salah);
    setMengirim(true);
    try {
      await ApiService.tambahFaskes({
        ...form,
        nama: form.nama.trim(),
        alamat: form.alamat.trim(),
        lat: Number(form.lat.replace(',', '.')),
        lng: Number(form.lng.replace(',', '.')),
      });
      setForm(KOSONG);
      await sinkronkan();
      onSuccess?.();
      onClose();
      dialog.show('Tersimpan', 'Tempat baru sudah masuk daftar.');
    } catch (err) {
      // 409 = invariant duplikat < 30 m, 403 = bukan Admin/Mitra
      setError(err.message);
    } finally {
      setMengirim(false);
    }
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
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Field label="Latitude" value={form.lat} onChangeText={set('lat')} keyboardType="numbers-and-punctuation" style={{ flex: 1 }} />
        <Field label="Longitude" value={form.lng} onChangeText={set('lng')} keyboardType="numbers-and-punctuation" style={{ flex: 1 }} />
      </View>
      <Field label="Jam buka" value={form.jamBuka} onChangeText={set('jamBuka')} placeholder="08:00 - 21:00" />
      <Field label="Telepon" value={form.telepon} onChangeText={set('telepon')} placeholder="022-xxxxxxx" keyboardType="phone-pad" />
      <Button title="Simpan" onPress={simpan} loading={mengirim} />
    </Sheet>
  );
}
