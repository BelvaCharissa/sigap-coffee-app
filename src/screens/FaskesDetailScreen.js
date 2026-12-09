import React, { useState, useReducer } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import Icon from '../components/Icon';
import colors from '../theme/colors';
import { space, radius, font } from '../theme/layout';
import { useAuth, perluLogin } from '../contexts/akun-mitra/application/AuthContext';
import { useSinkron } from '../services/SinkronService';
import { direktoriFaskesService } from '../contexts/direktori-faskes/application/DirektoriFaskesService';
import { ketersediaanObatService } from '../contexts/ketersediaan-obat/application/KetersediaanObatService';
import { pesananService } from '../contexts/ketersediaan-obat/application/PesananService';
import { rupiah, hargaObat, jarak } from '../shared/format';
import ModalLaporStok from '../components/ModalLaporStok';
import { Screen, Header, Card, Button, Tag, Field, Sheet, SectionTitle } from '../components/ui';
import { dialog } from '../components/Dialog';

export default function FaskesDetailScreen({ route, navigation }) {
  useSinkron(); // render ulang saat laporan stok / pesanan baru tersinkron
  const awal = route?.params?.faskes || direktoriFaskesService.getAll()[0];
  const faskes = direktoriFaskesService.getById(awal.id) || awal;
  const auth = useAuth();
  const { currentUser, ajukanKlaim, semuaKlaim } = auth;
  const isMitra = currentUser?.role === 'Mitra';
  const pengelola = isMitra && faskes.ownerUserId === currentUser?.id;

  const [lapor, setLapor] = useState(null);
  const [beli, setBeli] = useState(null);
  const [qty, setQty] = useState(1);
  const [catatan, setCatatan] = useState('');
  const [, refresh] = useReducer((n) => n + 1, 0);
  const [mengirim, setMengirim] = useState(null);

  const katalog = ketersediaanObatService.getKatalog();
  const pesanan = pesananService
    .getPesananByFaskes(faskes.id)
    .filter((p) => pengelola || p.pembeliId === currentUser?.id);

  const telepon = () => {
    if (faskes.telepon && faskes.telepon !== '-') Linking.openURL(`tel:${faskes.telepon}`);
    else dialog.show('Nomornya belum ada', `Kami belum punya nomor telepon ${faskes.nama}.`);
  };

  const bukaRute = () => navigation.navigate('MainTabs', { screen: 'Rute', params: { targetFaskes: faskes } });

  const kirimPesanan = async () => {
    setMengirim('pesan');
    try {
      await pesananService.buatPesanan({ faskesId: faskes.id, obatId: beli.id, jumlah: qty, catatan: catatan.trim() });
      setBeli(null);
      refresh();
      dialog.show('Pesananmu terkirim', 'Tunggu statusnya jadi "Siap diambil" sebelum berangkat, ya.');
    } catch (err) {
      dialog.show('Pesanan belum terkirim', err.message);
    } finally {
      setMengirim(null);
    }
  };

  const menunggu = semuaKlaim.some((k) => k.faskesId === faskes.id && k.status === 'Diajukan');

  const klaim = async () => {
    setMengirim('klaim');
    try {
      await ajukanKlaim(faskes.id);
      dialog.show('Klaim terkirim', 'Tunggu admin memeriksa dulu, ya.');
    } catch (err) {
      dialog.show('Belum bisa diklaim', err.message);
    } finally {
      setMengirim(null);
    }
  };

  const ubahStatus = async (id, status) => {
    setMengirim(id + status);
    try {
      await pesananService.updateStatusPesanan(id, status);
      refresh();
    } catch (err) {
      dialog.show('Status belum berubah', err.message);
    } finally {
      setMengirim(null);
    }
  };

  const bukaLapor = (obat) => {
    if (perluLogin(auth, dialog, navigation, 'melaporkan stok obat')) setLapor(obat);
  };

  const bukaPesan = (obat) => {
    if (!perluLogin(auth, dialog, navigation, 'memesan obat')) return;
    setQty(1);
    setCatatan('');
    setBeli(obat);
  };

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <Header title="Detail tempat" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={{ gap: space.md }}>
          <View style={styles.tags}>
            <Tag label={faskes.jenis} />
            {faskes.isClaimed ? <Tag label="Dikelola apoteker" icon="shield-checkmark" /> : <Tag label="Data dari warga" tone="gray" />}
          </View>
          <Text style={styles.name}>{faskes.nama}</Text>
          <Info icon="location-outline" text={`${faskes.alamat} (${jarak(faskes.jarakKm)})`} />
          <Info icon="time-outline" text={`Buka ${faskes.jamBuka}`} />
          <Info icon="call-outline" text={faskes.telepon || 'Belum ada nomor'} />
          <View style={styles.row}>
            <Button title="Telepon" icon="call-outline" variant="outline" onPress={telepon} style={{ flex: 1 }} />
            <Button title="Lihat rute" icon="navigate" onPress={bukaRute} style={{ flex: 1 }} />
          </View>
        </Card>

        {isMitra && !faskes.isClaimed ? (
          <Button
            title={menunggu ? 'Klaim menunggu admin' : 'Ini apotek saya, ajukan klaim'}
            icon="shield-checkmark-outline"
            variant="outline"
            disabled={menunggu}
            loading={mengirim === 'klaim'}
            onPress={klaim}
          />
        ) : null}

        <SectionTitle title="Obat di sini" />
        {katalog.map((obat) => {
          const stok = ketersediaanObatService.getStokFaskes(faskes.id, obat.id);
          const habis = stok.status === 'Habis';
          const ada = stok.status === 'Ada';
          const label = !stok.lastReportedAt
            ? 'Belum ada kabar'
            : `${habis ? 'Habis' : ada ? 'Tersedia' : 'Belum pasti'} · ${stok.kesegaran.split(' ')[0]}${stok.reportedByRole === 'Mitra' ? ' · dari apoteker' : ''}${stok.hasConflict ? ' · ada laporan berbeda' : ''}`;
          const keras = obat.golongan === 'Obat Keras';

          return (
            <Card key={obat.id} style={{ gap: space.md }}>
              <View style={styles.row}>
                <View style={styles.pill}>
                  <Icon name="pill" size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: space.xs }}>
                  <Text style={styles.obat}>{obat.nama}</Text>
                  <Text style={font.caption}>{obat.kategori}{keras ? ' · perlu resep' : ` · ± ${rupiah(hargaObat(obat.id))}`}</Text>
                  <Tag label={label} tone={habis ? 'red' : ada ? 'green' : 'gray'} />
                </View>
              </View>
              <View style={styles.row}>
                {pengelola ? (
                  <Button title="Perbarui stok" variant="outline" size="sm" onPress={() => bukaLapor(obat)} style={{ flex: 1 }} />
                ) : (
                  <>
                    <Button title="Lapor stok" variant="outline" size="sm" onPress={() => bukaLapor(obat)} style={{ flex: 1 }} />
                    <Button title="Pesan" size="sm" disabled={habis || keras} onPress={() => bukaPesan(obat)} style={{ flex: 1 }} />
                  </>
                )}
              </View>
            </Card>
          );
        })}

        <SectionTitle title={pengelola ? 'Pesanan masuk' : 'Pesananmu di sini'} />
        {pesanan.length === 0 ? (
          <Text style={[font.body, styles.empty]}>Belum ada pesanan.</Text>
        ) : (
          pesanan.map((p) => (
            <Card key={p.id} style={{ gap: space.sm }}>
              <Text style={styles.obat}>{p.obatNama}</Text>
              <Text style={font.body}>{p.jumlah} buah · {rupiah(p.totalHarga)}{pengelola ? ` · ${p.pembeliNama}` : ''}</Text>
              {p.catatan && p.catatan !== '-' ? <Text style={font.caption}>Catatan: {p.catatan}</Text> : null}
              <Tag label={p.status} tone={p.status === 'Dibatalkan' ? 'red' : p.status === 'Siap diambil' || p.status === 'Selesai' ? 'green' : 'amber'} />
              {pengelola && p.status === 'Menunggu konfirmasi' ? (
                <View style={styles.row}>
                  <Button title="Tolak" variant="outline" size="sm" loading={mengirim === p.id + 'Dibatalkan'} onPress={() => ubahStatus(p.id, 'Dibatalkan')} style={{ flex: 1 }} />
                  <Button title="Siapkan" size="sm" loading={mengirim === p.id + 'Sedang disiapkan'} onPress={() => ubahStatus(p.id, 'Sedang disiapkan')} style={{ flex: 1 }} />
                </View>
              ) : null}
              {pengelola && p.status === 'Sedang disiapkan' ? (
                <Button title="Siap diambil" size="sm" loading={mengirim === p.id + 'Siap diambil'} onPress={() => ubahStatus(p.id, 'Siap diambil')} />
              ) : null}
              {pengelola && p.status === 'Siap diambil' ? (
                <Button title="Sudah diambil" size="sm" variant="outline" loading={mengirim === p.id + 'Selesai'} onPress={() => ubahStatus(p.id, 'Selesai')} />
              ) : null}
              {!pengelola && p.status === 'Menunggu konfirmasi' ? (
                <Button title="Batalkan" size="sm" variant="outline" loading={mengirim === p.id + 'Dibatalkan'} onPress={() => ubahStatus(p.id, 'Dibatalkan')} />
              ) : null}
            </Card>
          ))
        )}
      </ScrollView>

      <Sheet visible={!!beli} onClose={() => setBeli(null)} title="Pesan obat" subtitle={faskes.nama}>
        {beli ? (
          <>
            <View>
              <Text style={font.heading}>{beli.nama}</Text>
              <Text style={font.body}>± {rupiah(hargaObat(beli.id))} per buah (harga pasti di apotek)</Text>
            </View>
            <View style={styles.between}>
              <Text style={font.label}>Jumlah (maks. 5)</Text>
              <View style={styles.stepper}>
                <TouchableOpacity style={styles.step} onPress={() => setQty(Math.max(1, qty - 1))} accessibilityLabel="Kurangi">
                  <Icon name="remove" size={18} color={colors.primary} />
                </TouchableOpacity>
                <Text style={styles.qty}>{qty}</Text>
                <TouchableOpacity style={styles.step} onPress={() => setQty(Math.min(5, qty + 1))} accessibilityLabel="Tambah">
                  <Icon name="add" size={18} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </View>
            <Field label="Catatan (boleh kosong)" value={catatan} onChangeText={setCatatan} placeholder="Misal: saya ambil jam 5 sore" />
            <View style={styles.between}>
              <Text style={font.label}>Total, bayar di tempat</Text>
              <Text style={styles.total}>{rupiah(qty * hargaObat(beli.id))}</Text>
            </View>
            <Button title="Kirim pesanan" onPress={kirimPesanan} loading={mengirim === 'pesan'} />
          </>
        ) : null}
      </Sheet>

      <ModalLaporStok visible={!!lapor} onClose={() => setLapor(null)} faskes={faskes} obat={lapor} onSuccess={refresh} />
    </Screen>
  );
}

function Info({ icon, text }) {
  return (
    <View style={styles.info}>
      <Icon name={icon} size={17} color={colors.primary} />
      <Text style={[font.body, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl, gap: space.md },
  tags: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  name: { fontSize: 20, fontWeight: '800', color: colors.text },
  info: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  row: { flexDirection: 'row', gap: space.sm },
  pill: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.primaryPastel, alignItems: 'center', justifyContent: 'center' },
  obat: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  empty: { textAlign: 'center', paddingVertical: space.md },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  step: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryPastel, alignItems: 'center', justifyContent: 'center' },
  qty: { minWidth: 18, textAlign: 'center', fontSize: 16, fontWeight: '800', color: colors.text },
  total: { fontSize: 18, fontWeight: '800', color: colors.primary },
});
