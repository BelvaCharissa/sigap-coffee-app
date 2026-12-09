import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Icon from './Icon';
import { LinearGradient } from 'expo-linear-gradient';
import colors, { gradients } from '../theme/colors';
import Art from './Art';
import { space, radius, font } from '../theme/layout';
import { jarak } from '../shared/format';
import { ketersediaanObatService } from '../contexts/ketersediaan-obat/application/KetersediaanObatService';
import { Card, Tag, Button } from './ui';

const RUPA = {
  Apotek: ['apotek', gradients.mint],
  Klinik: ['klinik', gradients.blue],
  Puskesmas: ['puskesmas', gradients.amber],
  'Rumah Sakit': ['rs', gradients.coral],
};
const STOK = {
  Ada: { tone: 'green', icon: 'checkmark-circle', text: 'tersedia' },
  Habis: { tone: 'red', icon: 'close-circle', text: 'habis' },
};

export default function FaskesCard({ faskes, stokInfo, obatName, onPressDetail, onPressRoute }) {
  const stok = STOK[stokInfo?.status] || { tone: 'gray', icon: 'help-circle', text: 'belum ada kabar' };

  // Tiga obat dengan laporan terbaru di faskes ini (dihitung dari laporan, bukan angka tetap)
  const daftar = ketersediaanObatService
    .getAllStokForFaskes(faskes.id)
    .filter((o) => o.stokInfo.lastReportedAt)
    .sort((a, b) => new Date(b.stokInfo.lastReportedAt) - new Date(a.stokInfo.lastReportedAt))
    .slice(0, 3);
  const adaHabis = daftar.some((o) => o.stokInfo.status === 'Habis');

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <LinearGradient colors={(RUPA[faskes.jenis] || RUPA.Apotek)[1]} style={styles.avatar}>
          <Art name={(RUPA[faskes.jenis] || RUPA.Apotek)[0]} size={50} />
        </LinearGradient>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.name} numberOfLines={2}>{faskes.nama}</Text>
          <Text style={font.caption} numberOfLines={1}>{faskes.jenis} · {jarak(faskes.jarakKm)}</Text>
          <Text style={font.caption} numberOfLines={1}>Buka {faskes.jamBuka}</Text>
        </View>
      </View>

      {obatName ? <Tag tone={stok.tone} icon={stok.icon} label={`${obatName.replace(/\s\d.*$/, '')} ${stok.text}`} /> : null}

      <View style={styles.stock}>
        <Text style={styles.stockTitle}>{faskes.isClaimed ? 'Laporan stok (ada apoteker pengelola)' : 'Laporan stok dari warga'}</Text>
        {daftar.length === 0 ? <Text style={font.caption}>Belum ada laporan stok di sini.</Text> : null}
        {daftar.map(({ obat, stokInfo }) => (
          <View key={obat.id} style={styles.stockRow}>
            <Text style={[font.caption, { flex: 1 }]} numberOfLines={1}>{obat.nama}</Text>
            <Text style={[styles.qty, stokInfo.status === 'Habis' && { color: colors.danger }]}>
              {stokInfo.status} · {stokInfo.kesegaran.split(' ')[0]}
            </Text>
          </View>
        ))}
        {daftar.length ? (
          <Text style={[styles.summary, adaHabis && { color: colors.danger }]}>
            {adaHabis ? 'Ada obat yang dilaporkan habis' : 'Obat yang dilaporkan masih ada'}
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button title="Rute" icon="navigate-outline" variant="outline" size="sm" onPress={onPressRoute} style={{ flex: 1 }} />
        <Button title="Lihat obat" size="sm" onPress={onPressDetail} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  avatar: { width: 64, height: 64, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  stock: { backgroundColor: colors.primarySubtle, borderRadius: radius.md, padding: space.md, gap: space.xs },
  stockTitle: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  stockRow: { flexDirection: 'row', gap: space.md },
  qty: { fontSize: 12, fontWeight: '700', color: colors.text },
  summary: { fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: space.xs },
  actions: { flexDirection: 'row', gap: space.sm },
});
