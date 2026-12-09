/**
 * Jelajah: fitur gabungan SIGAP dengan API dua kelompok lain.
 *  - Siaga acara budaya: acara besar dari KKB (ciciclaypot) + faskes terdekat, stok paracetamol/oralit,
 *    bahaya jalan, dan cuaca dari SIGAP -> skor kesiapan & tombol rute aman ke faskes.
 *  - Jalan sehat: rute jalan kaki budaya terukur dari NusaJalur (matchabaobei: langkah, kkal, durasi)
 *    + cuaca, bahaya jalan, dan faskes terdekat dari SIGAP -> rekomendasi berangkat & barang bawaan.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import Icon from '../components/Icon';
import colors from '../theme/colors';
import { space, radius, font } from '../theme/layout';
import { ApiService } from '../services/ApiService';
import { direktoriFaskesService } from '../contexts/direktori-faskes/application/DirektoriFaskesService';
import { ketersediaanObatService } from '../contexts/ketersediaan-obat/application/KetersediaanObatService';
import { kondisiJalanService } from '../contexts/kondisi-jalan/application/KondisiJalanService';
import { perkayaAcara, perkayaJalur, warnaLevel } from '../shared/integrasi';
import { tanggal, jarak } from '../shared/format';
import StatusData from '../components/StatusData';
import { Screen, Header, Card, Button, Tag, Chips } from '../components/ui';

const TAB = [
  { key: 'acara', label: 'Siaga acara budaya' },
  { key: 'jalan', label: 'Jalan sehat' },
];
const TARGET_KKAL = [
  { key: 'semua', label: 'Semua', min: null, max: null },
  { key: 'ringan', label: '< 150 kkal', min: null, max: 150 },
  { key: 'sedang', label: '150–300 kkal', min: 150, max: 300 },
  { key: 'berat', label: '> 300 kkal', min: 300, max: null },
];

function dataSigapLokal() {
  return {
    faskes: direktoriFaskesService.getAll(),
    statusStok: (fId, oId) => ketersediaanObatService.getStokFaskes(fId, oId).status,
    bahaya: kondisiJalanService.getBahayaAktif(),
    cuaca: kondisiJalanService.getCuacaSnapshot(),
  };
}

export default function JelajahScreen({ route, navigation }) {
  const [tab, setTab] = useState(route?.params?.tab || 'acara');
  const [target, setTarget] = useState('semua');
  const [acara, setAcara] = useState(null);
  const [jalur, setJalur] = useState(null);
  const [memuat, setMemuat] = useState(false);
  const [buka, setBuka] = useState(null);

  const muat = useCallback(async () => {
    setMemuat(true);
    if (tab === 'acara') {
      const res = await ApiService.siagaAcara({ minAttendance: 500 });
      const lokal = dataSigapLokal();
      setAcara({ ...res, acara: res.acara.map((a) => perkayaAcara(a, lokal)) });
    } else {
      const t = TARGET_KKAL.find((x) => x.key === target);
      const res = await ApiService.jelajahSehat({ minKcal: t.min, maxKcal: t.max });
      const { cuaca } = dataSigapLokal();
      setJalur({ ...res, jalur: res.jalur.map((j) => perkayaJalur(j, { cuaca })) });
    }
    setMemuat(false);
  }, [tab, target]);

  useEffect(() => { muat(); }, [muat]);

  const hasil = tab === 'acara' ? acara : jalur;
  const daftar = (tab === 'acara' ? acara?.acara : jalur?.jalur) || [];

  return (
    <Screen>
      <Header title="Jelajah sehat" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={memuat} onRefresh={muat} colors={[colors.primary]} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.bleed}>
          <Chips options={TAB} value={tab} onChange={(k) => { setTab(k); setBuka(null); }} />
        </View>

        <Text style={font.body}>
          {tab === 'acara'
            ? 'Acara ramai dari kelompok KKB, dicek terhadap faskes, stok obat, dan genangan di sekitarnya.'
            : 'Rute jalan kaki budaya dari NusaJalur, dicek terhadap cuaca, genangan, dan faskes terdekat.'}
        </Text>

        {tab === 'jalan' ? (
          <View style={styles.bleed}>
            <Chips options={TARGET_KKAL} value={target} onChange={setTarget} />
          </View>
        ) : null}

        <StatusData
          memuat={memuat && !hasil}
          sumber={hasil?.sumber}
          waktu={hasil?.cachedAt}
          pesan={hasil?.pesan}
          onCobaLagi={muat}
          tampilkanOnline
          label={tab === 'acara' ? 'KKB (ciciclaypot)' : 'NusaJalur (matchabaobei)'}
        />
        {hasil?.lewat ? <Text style={font.caption}>Diambil lewat {hasil.lewat}.</Text> : null}

        {!memuat && hasil && daftar.length === 0 ? (
          <Card style={styles.kosong}>
            <Icon name={tab === 'acara' ? 'acara' : 'walk'} size={36} color={colors.primaryMuted} />
            <Text style={font.heading}>{tab === 'acara' ? 'Belum ada acara' : 'Belum ada rute'}</Text>
            <Text style={[font.body, { textAlign: 'center' }]}>
              {hasil.sumber === 'Offline'
                ? 'Layanan kelompok lain sedang tidak terjangkau. Tarik ke bawah untuk mencoba lagi.'
                : 'Tidak ada data yang cocok untuk saat ini.'}
            </Text>
          </Card>
        ) : null}

        {tab === 'acara'
          ? daftar.map((a) => (
              <KartuAcara key={a.id} a={a} terbuka={buka === a.id} onToggle={() => setBuka(buka === a.id ? null : a.id)} navigation={navigation} />
            ))
          : daftar.map((j) => (
              <KartuJalur key={j.id} j={j} terbuka={buka === j.id} onToggle={() => setBuka(buka === j.id ? null : j.id)} navigation={navigation} />
            ))}
      </ScrollView>
    </Screen>
  );
}

function KartuAcara({ a, terbuka, onToggle, navigation }) {
  const k = a.kesiapan;
  const faskes = a.faskesTerdekat || [];
  const keRute = (f) => {
    const target = direktoriFaskesService.getById(f.id);
    if (target) navigation.navigate('MainTabs', { screen: 'Rute', params: { targetFaskes: target, fromEvent: a } });
  };
  return (
    <Card style={{ gap: space.sm }} onPress={onToggle}>
      <View style={styles.antara}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.judul}>{a.nama}</Text>
          <Text style={styles.tanggal}>{tanggal(a.tanggal)}{a.setting ? ` · ${a.setting === 'indoor' ? 'dalam ruangan' : 'luar ruangan'}` : ''}</Text>
          <Text style={font.caption} numberOfLines={1}>{a.lokasi}</Text>
        </View>
        {k ? (
          <View style={styles.skor}>
            <Text style={[styles.skorAngka, { color: warnaLevel(k.level) === 'red' ? colors.danger : colors.primary }]}>{k.skor}</Text>
            <Tag label={k.level} tone={warnaLevel(k.level)} />
          </View>
        ) : null}
      </View>
      <View style={styles.baris}>
        {a.estimasiPengunjung ? <Mini icon="people" teks={`± ${Number(a.estimasiPengunjung).toLocaleString('id-ID')} orang`} /> : null}
        {faskes[0] ? <Mini icon="medkit" teks={`${faskes[0].nama.split(' (')[0]} · ${jarak(faskes[0].jarakKm)}`} /> : null}
      </View>

      {terbuka ? (
        <View style={styles.detail}>
          {a.deskripsi ? <Text style={font.body}>{a.deskripsi}</Text> : null}
          {k?.alasan?.length ? (
            <View style={{ gap: 4 }}>
              <Text style={font.label}>Kenapa skornya {k.skor}?</Text>
              {k.alasan.map((x) => <Text key={x} style={font.caption}>• {x}</Text>)}
            </View>
          ) : null}
          <Text style={font.label}>Faskes terdekat dari lokasi acara</Text>
          {faskes.length === 0 ? <Text style={font.caption}>Data faskes SIGAP belum tersedia.</Text> : null}
          {faskes.map((f) => (
            <View key={f.id} style={styles.faskes}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.faskesNama}>{f.nama}</Text>
                <Text style={font.caption}>{f.jenis} · {jarak(f.jarakKm)}</Text>
                <View style={styles.baris}>
                  <Tag label={`Paracetamol: ${f.stokParacetamol ?? '?'}`} tone={f.stokParacetamol === 'Ada' ? 'green' : f.stokParacetamol === 'Habis' ? 'red' : 'gray'} />
                  <Tag label={`Oralit: ${f.stokOralit ?? '?'}`} tone={f.stokOralit === 'Ada' ? 'green' : f.stokOralit === 'Habis' ? 'red' : 'gray'} />
                </View>
              </View>
              <Button title="Rute" icon="navigate" size="sm" variant="outline" onPress={() => keRute(f)} />
            </View>
          ))}
          {a.bahayaSekitar?.length ? (
            <Text style={styles.peringatan}>⚠ {a.bahayaSekitar.length} laporan bahaya jalan dalam 1,5 km: {a.bahayaSekitar.map((b) => b.jenis).join(', ')}</Text>
          ) : null}
          <Text style={font.caption}>Data acara: kelompok KKB (ciciclaypot.stei.fun). Faskes, stok, dan bahaya: SIGAP.</Text>
        </View>
      ) : (
        <Text style={styles.lihat}>Lihat kesiapan & faskes terdekat</Text>
      )}
    </Card>
  );
}

function KartuJalur({ j, terbuka, onToggle, navigation }) {
  const r = j.rekomendasi;
  return (
    <Card style={{ gap: space.sm }} onPress={onToggle}>
      <View style={styles.antara}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.judul}>{j.judul}</Text>
          <Text style={font.caption} numberOfLines={1}>{[j.tema, j.kota, j.kesulitan].filter(Boolean).join(' · ')}</Text>
        </View>
        {r ? <Tag label={r.level} tone={warnaLevel(r.level)} /> : null}
      </View>
      <View style={styles.angka}>
        <Angka icon="footsteps" nilai={j.langkah != null ? Number(j.langkah).toLocaleString('id-ID') : '–'} satuan="langkah" />
        <Angka icon="flame" nilai={j.kkal ?? '–'} satuan="kkal" />
        <Angka icon="time" nilai={j.durasiMenit ?? '–'} satuan="menit" />
        <Angka icon="walk" nilai={j.jarakKm ?? '–'} satuan="km" />
      </View>
      {terbuka ? (
        <View style={styles.detail}>
          {j.deskripsi ? <Text style={font.body}>{j.deskripsi}</Text> : null}
          {r ? (
            <View style={{ gap: 4 }}>
              <Text style={font.label}>Saran SIGAP: {r.level}</Text>
              {r.alasan.map((x) => <Text key={x} style={font.caption}>• {x}</Text>)}
              <Text style={font.caption}>Bawa: {r.bawaan.join(', ')}</Text>
            </View>
          ) : null}
          {j.titik?.length ? (
            <View style={{ gap: 4 }}>
              <Text style={font.label}>Titik singgah ({j.titik.length})</Text>
              {j.titik.map((t) => (
                <Text key={t.waypointId || t.nama} style={font.caption}>• {t.nama}{t.umkmNama ? ` — UMKM ${t.umkmNama}` : ''}</Text>
              ))}
            </View>
          ) : j.jumlahTitik ? <Text style={font.caption}>{j.jumlahTitik} titik singgah</Text> : null}
          {j.faskesTerdekat ? (
            <View style={styles.faskes}>
              <View style={{ flex: 1 }}>
                <Text style={font.caption}>Faskes terdekat dari titik awal</Text>
                <Text style={styles.faskesNama}>{j.faskesTerdekat.nama} · {jarak(j.faskesTerdekat.jarakKm)}</Text>
              </View>
              <Button
                title="Detail"
                size="sm"
                variant="outline"
                onPress={() => {
                  const f = direktoriFaskesService.getById(j.faskesTerdekat.id);
                  if (f) navigation.navigate('FaskesDetail', { faskes: f });
                }}
              />
            </View>
          ) : null}
          <Text style={font.caption}>Data rute: NusaJalur (kelompok matchabaobei). Cuaca, bahaya, faskes: SIGAP.</Text>
        </View>
      ) : (
        <Text style={styles.lihat}>Lihat saran & titik singgah</Text>
      )}
    </Card>
  );
}

function Mini({ icon, teks }) {
  return (
    <View style={styles.mini}>
      <Icon name={icon} size={14} color={colors.primary} />
      <Text style={font.caption} numberOfLines={1}>{teks}</Text>
    </View>
  );
}

function Angka({ icon, nilai, satuan }) {
  return (
    <View style={{ alignItems: 'center', gap: 2 }}>
      <Icon name={icon} size={16} color={colors.primary} />
      <Text style={styles.angkaNilai}>{nilai}</Text>
      <Text style={styles.angkaSatuan}>{satuan}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xxl, gap: space.md },
  bleed: { marginHorizontal: -space.xl },
  kosong: { alignItems: 'center', gap: space.sm, padding: space.xl },
  antara: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  judul: { fontSize: 15, fontWeight: '800', color: colors.text },
  tanggal: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  skor: { alignItems: 'center', gap: 4 },
  skorAngka: { fontSize: 24, fontWeight: '800' },
  baris: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  detail: { gap: space.md, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  faskes: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.primarySubtle, borderRadius: radius.md, padding: space.md },
  faskesNama: { fontSize: 13.5, fontWeight: '700', color: colors.text },
  peringatan: { fontSize: 12.5, fontWeight: '700', color: colors.danger },
  lihat: { fontSize: 12.5, fontWeight: '700', color: colors.primary },
  angka: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  angkaNilai: { fontSize: 14, fontWeight: '800', color: colors.text },
  angkaSatuan: { fontSize: 11, color: colors.textTertiary },
});
