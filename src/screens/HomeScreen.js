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
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const event = events[0];
  const dekatAcara = event ? ApiService.findNearestApotekForEvent(event, faskesList) : null;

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

              {event ? (
                <Card
                  style={styles.event}
                  onPress={() => navigation.navigate('Rute', { targetFaskes: dekatAcara, fromEvent: event })}
                >
                  <Scene height={104} />
                  <LinearGradient colors={['rgba(10,45,34,0.05)', 'rgba(10,45,34,0.88)']} style={styles.eventShade}>
                    <Text style={styles.eventTitle} numberOfLines={1}>{event.nama}</Text>
                    <Text style={styles.eventText}>
                      {tanggal(event.tanggal)} · bakal ramai{eventsLive ? '' : ' · contoh jadwal'}
                    </Text>
                  </LinearGradient>
                </Card>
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
  event: { padding: 0, overflow: 'hidden', borderWidth: 0 },
  eventShade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end', padding: space.lg },
  eventTitle: { fontSize: 15, fontWeight: '800', color: colors.textLight },
  eventText: { fontSize: 12, color: 'rgba(255,255,255,0.92)', marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, marginTop: -space.sm },
  rowTitle: { fontSize: 14.5, fontWeight: '700', color: colors.text },
});
