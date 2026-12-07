import React, { useState, useEffect, useReducer } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Share } from 'react-native';
import Icon from '../components/Icon';
import colors from '../theme/colors';
import { space, radius, font } from '../theme/layout';
import { ruteAmanService } from '../contexts/rute-aman/application/RuteAmanService';
import { kondisiJalanService } from '../contexts/kondisi-jalan/application/KondisiJalanService';
import { direktoriFaskesService } from '../contexts/direktori-faskes/application/DirektoriFaskesService';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { ApiService } from '../services/ApiService';
import { jarak } from '../shared/format';
import ModalLaporBahaya from '../components/ModalLaporBahaya';
import { Screen, Header, IconButton, Card, Button, Tag, Chips, SectionTitle } from '../components/ui';
import { dialog } from '../components/Dialog';

export default function SafeRouteScreen({ route, navigation }) {
  const { currentUser } = useAuth();
  const allFaskes = direktoriFaskesService.getAll();
  const [faskesId, setFaskesId] = useState(route?.params?.targetFaskes?.id || allFaskes[0].id);
  const [event, setEvent] = useState(route?.params?.fromEvent || null);
  const [pilihan, setPilihan] = useState('opsiTeraman');
  const [steps, setSteps] = useState([]);
  const [showSteps, setShowSteps] = useState(false);
  const [lapor, setLapor] = useState(false);
  const [events, setEvents] = useState([]);
  const [showHambatan, setShowHambatan] = useState(false);
  const [muat, setMuat] = useState(0);
  const [, refresh] = useReducer((n) => n + 1, 0);

  // Tab ini tetap hidup, jadi ikuti tujuan baru setiap kali dibuka dari layar lain.
  useEffect(() => {
    if (route?.params?.targetFaskes) setFaskesId(route.params.targetFaskes.id);
    setEvent(route?.params?.fromEvent || null);
  }, [route?.params]);

  const faskes = allFaskes.find((f) => f.id === faskesId) || allFaskes[0];
  const rencana = ruteAmanService.hitungRuteKeFaskes(faskes);
  const aktif = rencana[pilihan];
  const bahaya = kondisiJalanService.getAllBahaya();
  const aman = aktif.skorAman >= 65;

  useEffect(() => {
    let alive = true;
    ApiService.fetchUserTrips({ apotek: faskes, event: event || undefined }).then((res) => {
      if (alive) setSteps(res?.steps || res?.data?.steps || []);
    });
    return () => { alive = false; };
  }, [faskesId, event, muat]);

  useEffect(() => {
    ApiService.fetchPeerCulturalEvents({ minAttendance: 500 }).then((res) => setEvents(res?.data || []));
  }, []);

  // Pindah titik berangkat ke acara berikutnya, sekalian pilih faskes terdekat dari sana.
  const gantiAcara = () => {
    const next = events[(events.findIndex((e) => e.id === event?.id) + 1) % events.length];
    setEvent(next);
    const dekat = ApiService.findNearestApotekForEvent(next, allFaskes);
    if (dekat) setFaskesId(dekat.id);
  };

  const bagikan = async () => {
    const pesan = `Aku mau ke ${faskes.nama}, ${faskes.alamat}. Kira-kira ${aktif.estimasiMenit} menit, ${aktif.via}.`;
    try {
      await Share.share({ message: pesan });
    } catch (_) {
      dialog.show('Salin pesan ini', pesan);
    }
  };

  const telepon = () => {
    if (faskes.telepon && faskes.telepon !== '-') Linking.openURL(`tel:${faskes.telepon}`);
    else dialog.show('Nomornya belum ada', `Kami belum punya nomor telepon ${faskes.nama}.`);
  };

  const benarkan = (id) => {
    try {
      kondisiJalanService.konfirmasiBahaya(id, currentUser);
      refresh();
      dialog.show('Makasih!', 'Laporanmu membantu orang lain yang mau lewat.');
    } catch (err) {
      dialog.show('Belum bisa', err.message);
    }
  };

  return (
    <Screen>
      <Header
        title="Rute aman"
        onBack={() => navigation.navigate('Beranda')}
        right={<IconButton icon="share-social-outline" label="Bagikan rute" onPress={bagikan} />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[font.label, styles.pad]}>Mau ke mana?</Text>
        <Chips options={allFaskes.map((f) => ({ key: f.id, label: f.nama }))} value={faskesId} onChange={setFaskesId} />

        <View style={styles.body}>
          <View style={styles.city}>
            <Icon name="hardware-chip-outline" size={18} color={colors.primary} />
            <Text style={[font.caption, { flex: 1 }]}>Pantauan banjir kota: gabungan data cuaca dan laporan warga.</Text>
          </View>

          {/* Ilustrasi, bukan peta sungguhan */}
          <View style={styles.map}>
            <View style={[styles.road, styles.roadA]} />
            <View style={[styles.road, styles.roadB]} />
            <View style={[styles.path, styles.pathH, !aman && styles.pathDanger]} />
            <View style={[styles.path, styles.pathV, !aman && styles.pathDanger]} />
            <View style={[styles.marker, styles.start]}>
              <Icon name="person" size={15} color={colors.textLight} />
            </View>
            <View style={[styles.marker, styles.end]}>
              <Icon name="medkit" size={15} color={colors.textLight} />
            </View>
            <View style={[styles.marker, styles.flood]}>
              <Icon name="water" size={15} color={colors.textLight} />
            </View>
            <Text style={styles.mapNote}>Gambaran rute</Text>
          </View>

          <Card style={{ gap: space.md }}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <Text style={styles.eta}>{aktif.estimasiMenit} menit</Text>
                <Text style={font.caption}>{jarak(aktif.jarakKm)} · {event ? `dari ${event.nama}` : 'dari lokasimu'}</Text>
              </View>
              <Tag tone={aman ? 'green' : 'red'} label={aman ? 'Aman dilewati' : 'Ada genangan'} />
            </View>
            <View style={styles.dest}>
              <View style={{ flex: 1 }}>
                <Text style={styles.destName}>{faskes.nama}</Text>
                <Text style={font.caption} numberOfLines={2}>{faskes.alamat}</Text>
              </View>
              <Button title="Telepon" icon="call" size="sm" onPress={telepon} />
            </View>
          </Card>

          {events.length ? (
            <Card style={{ gap: space.sm }}>
              <Text style={font.caption}>Berangkat dari acara ramai?</Text>
              <Text style={styles.destName}>{event ? event.nama : 'Belum dipilih'}</Text>
              {event ? <Text style={font.caption}>{event.lokasi}</Text> : null}
              <Button title={event ? 'Ganti acara' : 'Pilih acara'} icon="swap-horizontal" variant="outline" size="sm" onPress={gantiAcara} />
            </Card>
          ) : null}

          <SectionTitle title="Pilih jalur" />
          {[
            { key: 'opsiTeraman', title: 'Lebih aman' },
            { key: 'opsiTercepat', title: 'Lebih cepat' },
          ].map((o) => {
            const r = rencana[o.key];
            const selected = pilihan === o.key;
            return (
              <Card key={o.key} onPress={() => setPilihan(o.key)} style={[styles.option, selected && styles.optionActive]}>
                <Icon name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={colors.primary} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={font.heading}>{o.title}</Text>
                  <Text style={font.caption}>{r.via}</Text>
                  <Text style={font.caption}>{r.estimasiMenit} menit · {jarak(r.jarakKm)}</Text>
                </View>
                <View style={styles.score}>
                  <Text style={[styles.scoreNum, r.skorAman < 65 && { color: colors.danger }]}>{r.skorAman}</Text>
                  <Text style={styles.scoreText}>skor aman</Text>
                </View>
              </Card>
            );
          })}
          {rencana.semuaBerisiko ? <Text style={styles.warn}>Dua-duanya berisiko. Telepon dulu sebelum berangkat.</Text> : null}

          {steps.length ? (
            <Card style={{ gap: space.md }}>
              <TouchableOpacity style={styles.between} onPress={() => setShowSteps(!showSteps)}>
                <Text style={[font.heading, { flex: 1 }]}>Panduan jalan kaki ({steps.length} langkah)</Text>
                <Icon name={showSteps ? 'chevron-up' : 'chevron-down'} size={20} color={colors.primary} />
              </TouchableOpacity>
              {showSteps ? (
                <>
                  {steps.map((s) => (
                    <View key={s.step_number} style={styles.stepRow}>
                      <View style={styles.stepNum}><Text style={styles.stepNumText}>{s.step_number}</Text></View>
                      <View style={{ flex: 1 }}>
                        <Text style={font.body}>{s.instruksi}</Text>
                        <Text style={font.caption}>{s.jarak_meter} m</Text>
                        {s.catatan_keamanan || s.catatan ? <Text style={styles.tip}>{s.catatan_keamanan || s.catatan}</Text> : null}
                      </View>
                    </View>
                  ))}
                  <Text style={font.caption}>Ini masih contoh panduan, belum dihitung dari peta asli.</Text>
                  <Button title="Muat ulang panduan" icon="refresh" variant="soft" size="sm" onPress={() => setMuat((n) => n + 1)} />
                </>
              ) : null}
            </Card>
          ) : null}

          <Card onPress={() => setShowHambatan(!showHambatan)} style={styles.between}>
            <Text style={[font.heading, { flex: 1 }]}>Hambatan di jalan ({bahaya.length})</Text>
            <Icon name={showHambatan ? 'chevron-up' : 'chevron-down'} size={20} color={colors.primary} />
          </Card>
          {(showHambatan ? bahaya : []).map((b) => (
            <Card key={b.id} style={{ gap: space.sm }}>
              <View style={styles.between}>
                <Tag
                  tone={b.jenis === 'Banjir' ? 'red' : 'amber'}
                  icon={b.jenis === 'Banjir' ? 'water' : 'warning'}
                  label={b.ketinggianAirCm ? `${b.jenis} ±${b.ketinggianAirCm} cm` : b.jenis}
                />
                <Text style={font.caption}>{b.jumlahKonfirmasi} orang membenarkan</Text>
              </View>
              <Text style={styles.destName}>{b.lokasiNama}</Text>
              {b.deskripsi ? <Text style={font.body}>{b.deskripsi}</Text> : null}
              <Button title="Saya juga lihat" variant="outline" size="sm" onPress={() => benarkan(b.id)} />
            </Card>
          ))}
          <Button title="Lapor kondisi jalan" icon="add" onPress={() => setLapor(true)} />
        </View>
      </ScrollView>
      <ModalLaporBahaya visible={lapor} onClose={() => setLapor(false)} onSuccess={refresh} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.sm, paddingBottom: space.xl, gap: space.md },
  pad: { marginHorizontal: space.xl },
  body: { paddingHorizontal: space.xl, gap: space.md },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md },
  map: { height: 170, borderRadius: radius.lg, backgroundColor: colors.primaryPastel, overflow: 'hidden' },
  road: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.8)', height: 14, width: '140%', left: '-20%' },
  roadA: { top: 52, transform: [{ rotate: '-12deg' }] },
  roadB: { top: 118, transform: [{ rotate: '8deg' }] },
  path: { position: 'absolute', backgroundColor: colors.primary, borderRadius: 3 },
  pathH: { left: '18%', width: '62%', top: 122, height: 6 },
  pathV: { left: '78%', width: 6, top: 44, height: 84 },
  pathDanger: { backgroundColor: colors.danger },
  marker: {
    position: 'absolute', width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: colors.background, zIndex: 2,
  },
  start: { left: '12%', top: 109, backgroundColor: colors.primaryDark },
  end: { left: '74%', top: 28, backgroundColor: colors.primary },
  flood: { left: '46%', top: 70, backgroundColor: colors.danger },
  mapNote: { position: 'absolute', left: space.md, top: space.sm, fontSize: 11, fontWeight: '600', color: colors.primaryDark },
  eta: { fontSize: 26, fontWeight: '800', color: colors.primary },
  dest: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border },
  destName: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  optionActive: { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: colors.primarySubtle },
  score: { alignItems: 'center' },
  scoreNum: { fontSize: 22, fontWeight: '800', color: colors.primary },
  scoreText: { fontSize: 10, color: colors.textTertiary },
  warn: { fontSize: 13, fontWeight: '600', color: colors.danger },
  city: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.primarySubtle, borderRadius: radius.md, padding: space.md },
  tip: { fontSize: 12, color: colors.primaryDark },
  stepRow: { flexDirection: 'row', gap: space.md },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primaryPastel, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontSize: 12, fontWeight: '800', color: colors.primaryDark },
});
