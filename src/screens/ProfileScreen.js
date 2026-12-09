import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Linking } from 'react-native';
import Icon from '../components/Icon';
import { LinearGradient } from 'expo-linear-gradient';
import colors, { gradients } from '../theme/colors';
import { space, radius, font } from '../theme/layout';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { pesananService } from '../contexts/ketersediaan-obat/application/PesananService';
import { ketersediaanObatService } from '../contexts/ketersediaan-obat/application/KetersediaanObatService';
import { useSinkron } from '../services/SinkronService';
import StatusData from '../components/StatusData';
import { direktoriFaskesService } from '../contexts/direktori-faskes/application/DirektoriFaskesService';
import { ApiService } from '../services/ApiService';
import { Screen, Header, Card, Button, Tag } from '../components/ui';
import { dialog } from '../components/Dialog';

const PERAN = { Warga: 'Warga', Mitra: 'Apoteker', Admin: 'Admin' };

export default function ProfileScreen({ navigation }) {
  const { currentUser, isAuthenticated, logout, semuaKlaim, muatKlaim, putuskanKlaim } = useAuth();
  const sinkron = useSinkron();
  const [busy, setBusy] = useState(null);
  const pesanan = pesananService.getPesananByPembeli(currentUser?.id).length;

  useEffect(() => {
    if (currentUser?.role === 'Admin' || currentUser?.role === 'Mitra') muatKlaim().catch(() => {});
  }, [currentUser?.role]);
  const inisial = (currentUser?.nama || '?').split(' ').map((n) => n[0]).slice(0, 2).join('');

  const run = (key, task) => async () => {
    setBusy(key);
    try {
      await task();
    } catch (err) {
      dialog.show('Belum berhasil', err.message);
    } finally {
      setBusy(null);
    }
  };

  const cekServer = run('server', async () => {
    const res = await ApiService.checkHealth();
    dialog.show(
      res.isLive ? 'Server tersambung' : 'Server tidak tersambung',
      `${ApiService.getBaseUrl()}\n${res.isLive ? `Online, ${res.data.penyimpanan?.faskes ?? '-'} faskes, ${res.data.penyimpanan?.laporanStok ?? '-'} laporan stok.` : `${res.pesan}\nAplikasi memakai data tersimpan di HP.`}`
    );
  });

  const cekIntegrasi = run('peer', async () => {
    const [acara, jalan] = await Promise.all([ApiService.siagaAcara(), ApiService.jelajahSehat()]);
    const baris = (nama, r, n, satuan) =>
      `${nama}: ${r.sumber}${r.lewat ? ` lewat ${r.lewat}` : ''}, ${n} ${satuan}${r.cachedAt ? ` (cache ${new Date(r.cachedAt).toLocaleString('id-ID')})` : ''}${r.sumber !== 'Online' && r.pesan ? `\n  ${r.pesan}` : ''}`;
    dialog.show(
      'Status integrasi kelompok lain',
      `${baris('KKB (ciciclaypot)', acara, acara.acara.length, 'acara')}\n\n${baris('NusaJalur (matchabaobei)', jalan, jalan.jalur.length, 'rute')}\n\nLayanan integrasi: ${ApiService.getIntegrasiUrl() || 'belum diatur (EXPO_PUBLIC_INTEGRATION_URL)'}`
    );
  });

  const riwayat = () => {
    const list = ketersediaanObatService.getLaporanByUser(currentUser?.id).slice(0, 5);
    dialog.show(
      'Riwayat laporan stok',
      list.length
        ? list
            .map((l) => `${ketersediaanObatService.getObatById(l.obatId)?.nama}: ${l.status}\n${direktoriFaskesService.getById(l.faskesId)?.nama}`)
            .join('\n\n')
        : 'Kamu belum pernah melapor.'
    );
  };

  const putuskan = (k, setuju) => run(k.id, async () => {
    const hasil = await putuskanKlaim(k.id, setuju);
    dialog.show(setuju ? 'Klaim disetujui' : 'Klaim ditolak', `${hasil.faskesNama} · ${hasil.userNama}`);
  })();

  const keluar = () =>
    dialog.show('Mau keluar?', 'Kamu bisa masuk lagi kapan saja.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: async () => {
          await logout();
          navigation.getParent()?.reset({ index: 0, routes: [{ name: 'Landing' }] });
        },
      },
    ]);

  return (
    <Screen>
      <Header title="Akun saya" onBack={() => navigation.navigate('Beranda')} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.avatar}><Text style={styles.initial}>{inisial}</Text></View>
          <View style={{ flex: 1, gap: space.xs }}>
            <Text style={styles.name}>{currentUser?.nama || 'Tamu'}</Text>
            <Text style={font.caption}>{currentUser?.email}</Text>
            {currentUser?.nim ? <Text style={font.caption}>NIM {currentUser.nim}</Text> : null}
            <Tag label={PERAN[currentUser?.role] || 'Warga'} />
          </View>
        </View>

        <View style={styles.stats}>
          <Stat tint={gradients.amber} icon="star-outline" label="Skor kepercayaan" value={currentUser?.reputasi ?? 50} />
          <Stat tint={gradients.blue} icon="bag-handle-outline" label="Pesanan obat" value={pesanan} />
        </View>

        <StatusData {...sinkron} onCobaLagi={sinkron.muatUlang} />

        <Card style={styles.menu}>
          <Menu icon="walk-outline" title="Jelajah: acara budaya & jalan sehat" onPress={() => navigation.navigate('Jelajah')} />
          <Menu icon="time-outline" title="Riwayat laporan stok" onPress={riwayat} />
          <Menu icon="medkit-outline" title="Cari obat" onPress={() => navigation.navigate('Faskes')} />
          <Menu icon="book-outline" title="Panduan sakit" onPress={() => navigation.navigate('Edukasi')} last />
        </Card>

        {currentUser?.role === 'Admin' || currentUser?.role === 'Mitra' ? (
          <>
            <Text style={font.label}>{currentUser.role === 'Admin' ? 'Klaim apotek (perlu diputuskan admin)' : 'Klaim apotek saya'}</Text>
            {semuaKlaim.length === 0 ? <Text style={font.caption}>Belum ada klaim.</Text> : null}
            {semuaKlaim.map((k) => (
              <Card key={k.id} style={{ gap: space.sm }}>
                <Text style={styles.menuText}>{k.faskesNama}</Text>
                <Text style={font.caption}>{k.userNama} · {new Date(k.tanggalPengajuan).toLocaleDateString('id-ID')}</Text>
                <Tag label={k.status} tone={k.status === 'Disetujui' ? 'green' : k.status === 'Ditolak' ? 'red' : 'amber'} />
                {currentUser.role === 'Admin' && k.status === 'Diajukan' ? (
                  <View style={styles.stats}>
                    <Button title="Tolak" variant="outline" size="sm" loading={busy === k.id} onPress={() => putuskan(k, false)} style={{ flex: 1 }} />
                    <Button title="Setujui" size="sm" loading={busy === k.id} onPress={() => putuskan(k, true)} style={{ flex: 1 }} />
                  </View>
                ) : null}
              </Card>
            ))}
          </>
        ) : null}

        <Text style={font.label}>Untuk penguji</Text>
        <Card style={styles.menu}>
          <Menu icon="server-outline" title="Cek sambungan server" onPress={cekServer} loading={busy === 'server'} />
          <Menu icon="git-network-outline" title="Cek data kelompok lain" onPress={cekIntegrasi} loading={busy === 'peer'} />
          <Menu icon="document-text-outline" title="Buka dokumentasi API" onPress={() => Linking.openURL(`${ApiService.getBaseUrl()}/docs`)} last />
        </Card>

        {isAuthenticated ? (
          <Button title="Keluar" variant="outline" onPress={keluar} />
        ) : (
          <Button title="Masuk / daftar" onPress={() => navigation.navigate('Login')} />
        )}
      </ScrollView>
    </Screen>
  );
}

function Stat({ tint, icon, label, value }) {
  return (
    <LinearGradient colors={tint} style={styles.stat}>
      <View style={styles.statTop}>
        <Icon name={icon} size={16} color={colors.primary} />
        <Text style={styles.statLabel}>{label}</Text>
      </View>
      <Text style={styles.statValue}>{value}</Text>
    </LinearGradient>
  );
}

function Menu({ icon, title, onPress, loading, last }) {
  return (
    <TouchableOpacity style={[styles.menuItem, !last && styles.menuLine]} onPress={onPress}>
      <Icon name={icon} size={20} color={colors.primary} />
      <Text style={styles.menuText}>{title}</Text>
      {loading ? <ActivityIndicator size="small" color={colors.primary} /> : <Icon name="chevron-forward" size={18} color={colors.textTertiary} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl, gap: space.lg },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primaryPastel, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 24, fontWeight: '800', color: colors.primaryDark },
  name: { fontSize: 18, fontWeight: '800', color: colors.text },
  stats: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statLabel: { flex: 1, fontSize: 12, fontWeight: '600', color: colors.primaryDark },
  statValue: { fontSize: 28, fontWeight: '800', color: colors.primary },
  menu: { paddingVertical: space.xs },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 },
  menuLine: { borderBottomWidth: 1, borderBottomColor: colors.border },
  menuText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text },
});
