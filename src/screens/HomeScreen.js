import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import Icon from '../components/Icon';
import { LinearGradient } from 'expo-linear-gradient';
import colors, { gradients } from '../theme/colors';
import Art from '../components/Art';
import { space, radius, font, shadow } from '../theme/layout';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { direktoriFaskesService } from '../contexts/direktori-faskes/application/DirektoriFaskesService';
import { kondisiJalanService } from '../contexts/kondisi-jalan/application/KondisiJalanService';
import { ApiService } from '../services/ApiService';
import { sinkronkan, useSinkron } from '../services/SinkronService';
import { perkayaAcara, warnaLevel } from '../shared/integrasi';
import { ketersediaanObatService } from '../contexts/ketersediaan-obat/application/KetersediaanObatService';
import StatusData from '../components/StatusData';
import { Tag } from '../components/ui';
import { namaDepan, tanggal, jarak } from '../shared/format';
import Scene from '../components/Scene';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen, IconButton, Card, SectionTitle, SearchBar } from '../components/ui';

const GEDUNG = { Apotek: 'apotek', Klinik: 'klinik', Puskesmas: 'puskesmas', 'Rumah Sakit': 'rs' };

const MENU = [
  { to: 'Faskes', icon: 'pill', warna: gradients.brand, label: 'Cari obat' },
  { to: 'Rute', icon: 'navigate', warna: gradients.teal, label: 'Rute aman' },
  { to: 'Edukasi', icon: 'book', warna: gradients.gold, label: 'Panduan' },
  { to: 'Jelajah', icon: 'walk', warna: gradients.violet, label: 'Jelajah' },
];

export default function HomeScreen({ navigation }) {
  const { currentUser } = useAuth();
  const insets = useSafeAreaInsets();
  const sinkron = useSinkron();
  const weather = kondisiJalanService.getCuacaSnapshot();
  const [events, setEvents] = useState([]);
  const [trails, setTrails] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');

  const kata = query.trim().toLowerCase();
  const terdekat = direktoriFaskesService
    .search(kata, 'Semua')
    .sort((a, b) => a.jarakKm - b.jarakKm)
    .slice(0, kata ? 5 : 2);
  const banjir = kondisiJalanService.getBahayaAktif();

  // Pratinjau data dua kelompok lain; detail lengkapnya di layar Jelajah.
  const load = useCallback(async () => {
    const [acara, jalan] = await Promise.all([ApiService.siagaAcara({ minAttendance: 500 }), ApiService.jelajahSehat()]);
    const lokal = {
      faskes: direktoriFaskesService.getAll(),
      statusStok: (fId, oId) => ketersediaanObatService.getStokFaskes(fId, oId).status,
      bahaya: kondisiJalanService.getBahayaAktif(),
      cuaca: kondisiJalanService.getCuacaSnapshot(),
    };
    setEvents(acara.acara.slice(0, 5).map((e) => perkayaAcara(e, lokal)));
    setTrails(jalan.jalur.slice(0, 5));
  }, [sinkron.waktu]);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await sinkronkan();
    await load();
    setRefreshing(false);
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingBottom: space.xxl }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
      >
        <LinearGradient colors={gradients.header} style={[styles.hero, { paddingTop: insets.top + space.lg }]}>
          <View style={styles.bulat} />
          <View style={styles.sapa}>
            <TouchableOpacity style={styles.avatar} onPress={() => navigation.navigate('Profil')} accessibilityLabel="Buka profil">
              <Art name="akun" size={46} shadow={false} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.halo}>Halo{currentUser?.nama ? `, ${namaDepan(currentUser.nama)}` : ''}</Text>
              <View style={styles.location}>
                <Icon name="location-sharp" size={14} color={colors.textLight} />
                <Text style={styles.locationText}>Dago, Bandung</Text>
              </View>
            </View>
            <IconButton icon="notifications" label="Notifikasi" color={colors.textLight} onPress={() => navigation.navigate('Profil')} />
          </View>

          <SearchBar value={query} onChangeText={setQuery} placeholder="Cari apotek atau jalan" />
        </LinearGradient>

        <View style={styles.content}>
          {!kata ? (
            <>
              <StatusData {...sinkron} onCobaLagi={sinkron.muatUlang} />
              <Card style={styles.weather} onPress={() => navigation.navigate('Rute')}>
                <Art name={weather.curahHujanMm > 0.1 ? 'hujan' : 'cerah'} size={44} shadow={false} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.weatherTitle}>{weather.kondisi}{weather.suhu != null ? `, ${Math.round(weather.suhu)}°C` : ''}</Text>
                  <Text style={[styles.warn, !banjir.length && { color: colors.primary }]}>
                    {banjir.length ? `${banjir.length} titik genangan di sekitar` : 'Jalan aman, belum ada genangan'}
                  </Text>
                </View>
                <Icon name="chevron-forward" size={18} color={colors.textTertiary} />
              </Card>

              <View style={styles.grid}>
                {MENU.map((m) => (
                  <TouchableOpacity key={m.to} style={styles.tile} onPress={() => navigation.navigate(m.to)} activeOpacity={0.85}>
                    <LinearGradient colors={m.warna} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tileBox}>
                      <Icon name={m.icon} size={30} color={colors.textLight} />
                    </LinearGradient>
                    <Text style={styles.tileText}>{m.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {events.length ? (
                <View style={{ gap: space.md }}>
                  <SectionTitle title="Siaga acara budaya" action="Lihat semua" onAction={() => navigation.navigate('Jelajah', { tab: 'acara' })} />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.bleed}
                    contentContainerStyle={styles.events}
                  >
                    {events.map((e) => (
                      <Card key={e.id} style={styles.event} onPress={() => navigation.navigate('Jelajah', { tab: 'acara' })}>
                        <Scene height={70} />
                        <View style={styles.eventBody}>
                          <Text style={styles.eventTitle} numberOfLines={1}>{e.nama}</Text>
                          <Text style={styles.eventDate}>{tanggal(e.tanggal)}</Text>
                          <Text style={font.caption} numberOfLines={1}>{e.lokasi}</Text>
                          {e.kesiapan ? (
                            <View style={styles.kesiapan}>
                              <Tag label={`Kesiapan ${e.kesiapan.level}`} tone={warnaLevel(e.kesiapan.level)} />
                              {e.faskesTerdekat?.[0] ? <Text style={font.caption} numberOfLines={1}>Faskes {jarak(e.faskesTerdekat[0].jarakKm)}</Text> : null}
                            </View>
                          ) : null}
                        </View>
                      </Card>
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              {trails.length ? (
                <View style={{ gap: space.md }}>
                  <SectionTitle title="Jalan sehat sambil wisata" action="Lihat semua" onAction={() => navigation.navigate('Jelajah', { tab: 'jalan' })} />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.bleed}
                    contentContainerStyle={styles.events}
                  >
                    {trails.map((t) => (
                      <Card key={t.id} style={styles.trail} onPress={() => navigation.navigate('Jelajah', { tab: 'jalan' })}>
                        <Text style={styles.eventTitle} numberOfLines={1}>{t.judul}</Text>
                        <Text style={font.caption} numberOfLines={1}>{[t.tema, t.kota].filter(Boolean).join(' · ')}</Text>
                        <View style={styles.angka}>
                          <Angka icon="footsteps" nilai={Number(t.langkah || 0).toLocaleString('id-ID')} satuan="langkah" />
                          <Angka icon="flame" nilai={t.kkal ?? '–'} satuan="kkal" />
                          <Angka icon="time" nilai={t.durasiMenit ?? '–'} satuan="menit" />
                        </View>
                      </Card>
                    ))}
                  </ScrollView>
                </View>
              ) : null}
            </>
          ) : null}

          <SectionTitle
            title={kata ? 'Hasil pencarian' : 'Paling dekat'}
            action="Lihat semua"
            onAction={() => navigation.navigate('Faskes')}
          />
          {terdekat.length === 0 ? <Text style={font.body}>Belum ada tempat yang cocok.</Text> : null}
          {terdekat.map((f) => (
            <Card key={f.id} style={styles.row} onPress={() => navigation.navigate('FaskesDetail', { faskes: f })}>
              <Art name={GEDUNG[f.jenis] || 'apotek'} size={48} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle} numberOfLines={1}>{f.nama}</Text>
                <Text style={font.caption}>{f.jenis} · {jarak(f.jarakKm)}</Text>
              </View>
              <Icon name="chevron-forward" size={18} color={colors.textTertiary} />
            </Card>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

function Angka({ icon, nilai, satuan }) {
  return (
    <View style={styles.angkaItem}>
      <Icon name={icon} size={16} color={colors.primary} />
      <Text style={styles.angkaNilai}>{nilai}</Text>
      <Text style={styles.angkaSatuan}>{satuan}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.xl, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' },
  bulat: { position: 'absolute', top: -70, right: -50, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.12)' },
  sapa: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  halo: { fontSize: 20, fontWeight: '800', color: colors.textLight },
  location: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: 2 },
  locationText: { fontSize: 13, color: colors.textLight },
  content: { paddingHorizontal: space.xl, paddingTop: space.xl, gap: space.xl },
  weather: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  weatherTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  warn: { fontSize: 12.5, fontWeight: '600', color: colors.danger, marginTop: 2 },
  grid: { flexDirection: 'row', justifyContent: 'space-between' },
  tile: { width: '23%', alignItems: 'center', gap: space.sm },
  tileBox: { width: 62, height: 62, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', ...shadow },
  tileText: { fontSize: 12, fontWeight: '700', color: colors.text, textAlign: 'center' },
  bleed: { marginHorizontal: -space.xl },
  events: { gap: space.md, paddingHorizontal: space.xl, paddingBottom: space.xs },
  event: { width: 250, padding: 0, overflow: 'hidden' },
  eventBody: { padding: space.md, gap: 2 },
  kesiapan: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 4 },
  eventTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  eventDate: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  trail: { width: 230, padding: space.md, gap: 2 },
  angka: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  angkaItem: { alignItems: 'center', gap: 2 },
  angkaNilai: { fontSize: 14, fontWeight: '800', color: colors.text },
  angkaSatuan: { fontSize: 11, color: colors.textTertiary },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, marginTop: -space.sm },
  rowTitle: { fontSize: 14.5, fontWeight: '700', color: colors.text },
});
