import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Linking } from 'react-native';
import Icon from '../components/Icon';
import { LinearGradient } from 'expo-linear-gradient';
import colors, { gradients } from '../theme/colors';
import { space, radius, font } from '../theme/layout';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { pesananService } from '../contexts/ketersediaan-obat/application/PesananService';
import { ketersediaanObatService } from '../contexts/ketersediaan-obat/application/KetersediaanObatService';
import { direktoriFaskesService } from '../contexts/direktori-faskes/application/DirektoriFaskesService';
import { ApiService } from '../services/ApiService';
import { Screen, Header, Card, Button, Tag } from '../components/ui';
import { dialog } from '../components/Dialog';

const PERAN = { Warga: 'Warga', Mitra: 'Apoteker', Admin: 'Admin' };

export default function ProfileScreen({ navigation }) {
  const { currentUser, switchRole, logout, semuaKlaim, setujuiKlaim, tolakKlaim } = useAuth();
  const [busy, setBusy] = useState(null);
  const pesanan = pesananService.getPesananByPembeli(currentUser?.id).length;
  const inisial = (currentUser?.nama || '?').split(' ').map((n) => n[0]).slice(0, 2).join('');

  const run = (key, task) => async () => {
    setBusy(key);
    await task();
    setBusy(null);
  };

  const cekServer = run('server', async () => {
    const res = await ApiService.checkHealth();
    dialog.show(
      res.isLive ? 'Server tersambung' : 'Server tidak tersambung',
      `${ApiService.getBaseUrl()}\n${res.isLive ? 'Semua baik.' : 'Aplikasi sedang memakai data di HP.'}`
    );
  });

  const cekIntegrasi = run('peer', async () => {
    const kkb = await ApiService.fetchPeerCulturalEvents({ minAttendance: 500 });
    const trip = await ApiService.fetchUserTrips();
    const matcha = await ApiService.fetchPeerMatcha();
    const data = trip.data || trip;
    const live = kkb.status === 'Online';
    dialog.show(
      'Data kelompok lain',
      `matchabaobei: ${matcha.status}, ${matcha.data?.length || 0} rute jalan${matcha.success ? '.' : ' (data contoh).'}\n\n${ApiService.getKkbSubdomain()}.stei.fun\n${kkb.data?.length || 0} acara ditampilkan${live ? '.' : ' (data contoh).'}\n\nPanduan jalan: ${data.total_steps} langkah, ${data.total_distance_meter} m, ${data.total_duration_minutes} menit.`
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

  const berikutnya = { Warga: 'mitra', Mitra: 'admin', Admin: 'warga' }[currentUser?.role] || 'mitra';

  const setujui = (k) => {
    setujuiKlaim(k.id);
    const faskes = direktoriFaskesService.getById(k.faskesId);
    if (faskes) faskes.isClaimed = true;
  };

  const keluar = () =>
    dialog.show('Mau keluar?', 'Kamu bisa masuk lagi kapan saja.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: () => {
          logout();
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
            <Text style={styles.name}>{currentUser?.nama}</Text>
            <Text style={font.caption}>{currentUser?.email}</Text>
            {currentUser?.nim ? <Text style={font.caption}>NIM {currentUser.nim}</Text> : null}
            <Tag label={PERAN[currentUser?.role] || 'Warga'} />
          </View>
        </View>

        <View style={styles.stats}>
          <Stat tint={gradients.amber} icon="star-outline" label="Skor kepercayaan" value={currentUser?.reputasi ?? 50} />
          <Stat tint={gradients.blue} icon="bag-handle-outline" label="Pesanan obat" value={pesanan} />
        </View>

        <Card style={styles.menu}>
          <Menu
            icon="swap-horizontal-outline"
            title={`Ganti peran ke ${{ warga: 'warga', mitra: 'apoteker', admin: 'admin' }[berikutnya]}`}
            onPress={() => switchRole(berikutnya)}
          />
          <Menu icon="time-outline" title="Riwayat laporan stok" onPress={riwayat} />
          <Menu icon="medkit-outline" title="Cari obat" onPress={() => navigation.navigate('Faskes')} />
          <Menu icon="book-outline" title="Panduan sakit" onPress={() => navigation.navigate('Edukasi')} last />
        </Card>

        {currentUser?.role === 'Admin' ? (
          <>
            <Text style={font.label}>Klaim apotek</Text>
            {semuaKlaim.map((k) => (
              <Card key={k.id} style={{ gap: space.sm }}>
                <Text style={styles.menuText}>{k.namaFaskes}</Text>
                <Text style={font.caption}>{k.pemohonNama} · {k.tanggal}</Text>
                <Tag label={k.status} tone={k.status === 'Disetujui' ? 'green' : k.status === 'Ditolak' ? 'red' : 'amber'} />
                {k.status.startsWith('Menunggu') ? (
                  <View style={styles.stats}>
                    <Button title="Tolak" variant="outline" size="sm" onPress={() => tolakKlaim(k.id)} style={{ flex: 1 }} />
                    <Button title="Setujui" size="sm" onPress={() => setujui(k)} style={{ flex: 1 }} />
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

        <Button title="Keluar" variant="outline" onPress={keluar} />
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
