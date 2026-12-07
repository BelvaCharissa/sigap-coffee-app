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
import { namaDepan, tanggal, jarak } from '../shared/format';
import Scene from '../components/Scene';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen, IconButton, Card, SectionTitle, SearchBar } from '../components/ui';
import { dialog } from '../components/Dialog';

const GEDUNG = { Apotek: 'apotek', Klinik: 'klinik', Puskesmas: 'puskesmas', 'Rumah Sakit': 'rs' };

const MENU = [
  { to: 'Faskes', icon: 'pill', warna: gradients.brand, label: 'Cari obat' },
  { to: 'Rute', icon: 'navigate', warna: gradients.teal, label: 'Rute aman' },
  { to: 'Edukasi', icon: 'book', warna: gradients.gold, label: 'Panduan' },
  { to: 'Profil', icon: 'bag-handle', warna: gradients.violet, label: 'Pesananku' },
];

export default function HomeScreen({ navigation }) {
  const { currentUser } = useAuth();
  const insets = useSafeAreaInsets();
  const [weather, setWeather] = useState(kondisiJalanService.getCuacaSnapshot());
  const [events, setEvents] = useState([]);
  const [eventsLive, setEventsLive] = useState(false);
  const [trails, setTrails] = useState([]);
  const [trailsLive, setTrailsLive] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');

  const faskesList = direktoriFaskesService.getAll();
  const kata = query.trim().toLowerCase();
  const terdekat = direktoriFaskesService
    .search(kata, 'Semua')
    .sort((a, b) => a.jarakKm - b.jarakKm)
    .slice(0, kata ? 5 : 2);
  const banjir = kondisiJalanService.getBahayaAktif();

  const load = useCallback(async () => {
    const cuaca = await ApiService.fetchLiveWeather(-6.89, 107.61);
    if (cuaca) {
      kondisiJalanService.setCuacaSnapshot(cuaca);
      setWeather(cuaca);
    }
    const res = await ApiService.fetchPeerCulturalEvents({ minAttendance: 500 });
    setEvents(Array.isArray(res?.data) ? res.data : []);
    setEventsLive(res?.status === 'Online');
    const rute = await ApiService.fetchPeerMatcha();
    setTrails(Array.isArray(rute?.data) ? rute.data : []);
    setTrailsLive(!!rute?.success);
  }, []);

  const bukaRute = (t) =>
    dialog.show(
      t.title,
      `${t.description}\n\n${t.city} · ${t.distance_km} km · ${t.est_duration_min} menit\n± ${Number(t.est_steps || 0).toLocaleString('id-ID')} langkah · ± ${t.est_kcal} kkal\n${t.waypoints_count} titik singgah · ${t.difficulty}\n\nData rute dari NusaJalur (kelompok matchabaobei).`
    );

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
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
              <Text style={styles.halo}>Halo, {namaDepan(currentUser?.nama)}</Text>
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
              <Card style={styles.weather} onPress={() => navigation.navigate('Rute')}>
                <Art name={weather.curahHujanMm > 0.1 ? 'hujan' : 'cerah'} size={44} shadow={false} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.weatherTitle}>{weather.kondisi}, {Math.round(weather.suhu)}°C</Text>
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
                  <SectionTitle title="Acara budaya" />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.bleed}
                    contentContainerStyle={styles.events}
                  >
                    {events.map((e) => {
                      const dekat = ApiService.findNearestApotekForEvent(e, faskesList);
                      return (
                        <Card
                          key={e.id}
                          style={styles.event}
                          onPress={() => navigation.navigate('Rute', { targetFaskes: dekat, fromEvent: e })}
                        >
                          <Scene height={86} />
                          <View style={styles.eventBody}>
                            <Text style={styles.eventTitle} numberOfLines={1}>{e.nama}</Text>
                            <Text style={styles.eventDate}>{tanggal(e.tanggal)} · {e.waktu}</Text>
                            <Text style={font.caption} numberOfLines={1}>{e.lokasi}</Text>
                            {e.estimasi_pengunjung ? (
                              <Text style={font.caption}>± {e.estimasi_pengunjung.toLocaleString('id-ID')} pengunjung</Text>
                            ) : null}
                          </View>
                        </Card>
                      );
                    })}
                  </ScrollView>
                  {!eventsLive ? <Text style={font.caption}>Masih contoh jadwal, belum dari API kelompok lain.</Text> : null}
                </View>
              ) : null}

              {trails.length ? (
                <View style={{ gap: space.md }}>
                  <SectionTitle title="Jalan sehat sambil wisata" />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.bleed}
                    contentContainerStyle={styles.events}
                  >
                    {trails.map((t) => (
                      <Card key={t.trail_id} style={styles.trail} onPress={() => bukaRute(t)}>
                        <Text style={styles.eventTitle} numberOfLines={1}>{t.title}</Text>
                        <Text style={font.caption} numberOfLines={1}>{t.theme} · {t.city}</Text>
                        <View style={styles.angka}>
                          <Angka icon="footsteps" nilai={Number(t.est_steps || 0).toLocaleString('id-ID')} satuan="langkah" />
                          <Angka icon="flame" nilai={t.est_kcal} satuan="kkal" />
                          <Angka icon="time" nilai={t.est_duration_min} satuan="menit" />
                        </View>
                      </Card>
                    ))}
                  </ScrollView>
                  <Text style={font.caption}>
                    {trailsLive ? 'Dari NusaJalur, kelompok matchabaobei.' : 'Masih contoh rute, belum dari API matchabaobei.'}
                  </Text>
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
