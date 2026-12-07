import React, { useState, useReducer } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import Icon from '../components/Icon';
import colors from '../theme/colors';
import { space, radius, font } from '../theme/layout';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { direktoriFaskesService } from '../contexts/direktori-faskes/application/DirektoriFaskesService';
import { ketersediaanObatService } from '../contexts/ketersediaan-obat/application/KetersediaanObatService';
import { pesananService } from '../contexts/ketersediaan-obat/application/PesananService';
import { rupiah, hargaObat, jarak } from '../shared/format';
import ModalLaporStok from '../components/ModalLaporStok';
import { Screen, Header, Card, Button, Tag, Field, Sheet, SectionTitle } from '../components/ui';
import { dialog } from '../components/Dialog';

export default function FaskesDetailScreen({ route, navigation }) {
  const faskes = route?.params?.faskes || direktoriFaskesService.getAll()[0];
  const { currentUser, ajukanKlaim, semuaKlaim } = useAuth();
  const isMitra = currentUser?.role === 'Mitra';

  const [lapor, setLapor] = useState(null);
  const [beli, setBeli] = useState(null);
  const [qty, setQty] = useState(1);
  const [catatan, setCatatan] = useState('');
  const [, refresh] = useReducer((n) => n + 1, 0);

  const katalog = ketersediaanObatService.getKatalog();
  const jumlah = ketersediaanObatService.getSummaryObatTersedia(faskes.id);
  const pesanan = pesananService
    .getPesananByFaskes(faskes.id)
    .filter((p) => isMitra || p.pembeliId === currentUser?.id);

  const telepon = () => {
    if (faskes.telepon && faskes.telepon !== '-') Linking.openURL(`tel:${faskes.telepon}`);
    else dialog.show('Nomornya belum ada', `Kami belum punya nomor telepon ${faskes.nama}.`);
  };

  const bukaRute = () => navigation.navigate('MainTabs', { screen: 'Rute', params: { targetFaskes: faskes } });

  const kirimPesanan = () => {
    pesananService.buatPesanan({
      faskesId: faskes.id,
      faskesNama: faskes.nama,
      obatId: beli.id,
      obatNama: beli.nama,
      jumlah: qty,
      hargaSatuan: hargaObat(beli.id),
      pembeliId: currentUser?.id,
      pembeliNama: currentUser?.nama,
      metode: 'Ambil sendiri',
      catatan: catatan.trim() || '-',
    });
    setBeli(null);
    refresh();
    dialog.show('Pesananmu tercatat', 'Tunggu statusnya jadi "Siap diambil" sebelum berangkat, ya.');
  };

  const menunggu = semuaKlaim.some((k) => k.faskesId === faskes.id && k.status.startsWith('Menunggu'));

  const klaim = () => {
    try {
      ajukanKlaim(faskes.id, faskes.nama);
      dialog.show('Klaim terkirim', 'Tunggu admin memeriksa dulu, ya.');
    } catch (err) {
      dialog.show('Belum bisa diklaim', err.message);
    }
  };

  const ubahStatus = (id, status) => {
    pesananService.updateStatusPesanan(id, status);
    refresh();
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
            onPress={klaim}
          />
        ) : null}

        <SectionTitle title="Obat di sini" />
        {katalog.map((obat) => {
          const stok = ketersediaanObatService.getStokFaskes(faskes.id, obat.id);
          const hitung = jumlah.find((j) => j.id === obat.id);
          const habis = stok.status === 'Habis' || hitung?.jumlah === 0;
          const ada = !habis && (stok.status === 'Ada' || hitung?.jumlah > 0);
          const label = habis ? 'Habis' : hitung ? `Sisa ${hitung.jumlah} ${hitung.satuan}` : ada ? 'Tersedia' : 'Belum ada kabar';

          return (
            <Card key={obat.id} style={{ gap: space.md }}>
              <View style={styles.row}>
                <View style={styles.pill}>
                  <Icon name="pill" size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: space.xs }}>
                  <Text style={styles.obat}>{obat.nama}</Text>
                  <Text style={font.caption}>{obat.kategori} · {rupiah(hargaObat(obat.id))}</Text>
                  <Tag label={label} tone={habis ? 'red' : ada ? 'green' : 'gray'} />
                </View>
              </View>
              <View style={styles.row}>
                {isMitra ? (
                  <Button title="Perbarui stok" variant="outline" size="sm" onPress={() => setLapor(obat)} style={{ flex: 1 }} />
                ) : (
                  <>
                    <Button title="Lapor stok" variant="outline" size="sm" onPress={() => setLapor(obat)} style={{ flex: 1 }} />
                    <Button title="Pesan" size="sm" disabled={!ada} onPress={() => { setQty(1); setCatatan(''); setBeli(obat); }} style={{ flex: 1 }} />
                  </>
                )}
              </View>
            </Card>
          );
        })}

        <SectionTitle title={isMitra ? 'Pesanan masuk' : 'Pesananmu di sini'} />
        {pesanan.length === 0 ? (
          <Text style={[font.body, styles.empty]}>Belum ada pesanan.</Text>
        ) : (
          pesanan.map((p) => (
            <Card key={p.id} style={{ gap: space.sm }}>
              <Text style={styles.obat}>{p.obatNama}</Text>
              <Text style={font.body}>{p.jumlah} buah · {rupiah(p.totalHarga)}{isMitra ? ` · ${p.pembeliNama}` : ''}</Text>
              {p.catatan && p.catatan !== '-' ? <Text style={font.caption}>Catatan: {p.catatan}</Text> : null}
              <Tag label={p.status} tone="amber" />
              {isMitra ? (
                <View style={styles.row}>
                  <Button title="Disiapkan" variant="outline" size="sm" onPress={() => ubahStatus(p.id, 'Sedang disiapkan')} style={{ flex: 1 }} />
                  <Button title="Siap diambil" size="sm" onPress={() => ubahStatus(p.id, 'Siap diambil')} style={{ flex: 1 }} />
                </View>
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
              <Text style={font.body}>{rupiah(hargaObat(beli.id))} per buah</Text>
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
            <Button title="Kirim pesanan" onPress={kirimPesanan} />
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
