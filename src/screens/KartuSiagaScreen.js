import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import { space, font } from '../theme/layout';
import { pemilihKartuService } from '../contexts/panduan-siaga/domain/PemilihKartu';
import KartuSiagaCard from '../components/KartuSiagaCard';
import { Screen, Header, SearchBar, Chips } from '../components/ui';

const FILTER = [
  { key: 'Semua', label: 'Semua' },
  { key: 'RUMAH', label: 'Di rumah' },
  { key: 'PUSKESMAS', label: 'Puskesmas' },
  { key: 'IGD', label: 'IGD' },
];

export default function KartuSiagaScreen({ navigation }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('Semua');
  const list = pemilihKartuService.pilihBerdasarkanKeluhan(query, filter);

  return (
    <Screen>
      <Header title="Panduan sakit" onBack={() => navigation.navigate('Beranda')} />
      <FlatList
        data={list}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.top}>
            <Text style={[font.body, styles.pad]}>Bingung harus ke dokter atau cukup istirahat? Cari keluhannya di sini.</Text>
            <SearchBar value={query} onChangeText={setQuery} placeholder="Misal: demam, diare, sesak" style={styles.pad} />
            <Chips options={FILTER} value={filter} onChange={setFilter} />
          </View>
        }
        ListEmptyComponent={<Text style={[font.body, styles.note]}>Belum ada panduan untuk kata itu. Kalau ragu, periksa ke faskes ya.</Text>}
        ListFooterComponent={<Text style={[font.caption, styles.note]}>Panduan awal dari rujukan Kemenkes RI dan WHO, bukan pengganti dokter.</Text>}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <KartuSiagaCard kartu={item} onPress={() => navigation.navigate('KartuDetail', { kartu: item })} />
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: space.xl },
  top: { gap: space.md, paddingTop: space.sm, paddingBottom: space.lg },
  pad: { marginHorizontal: space.xl },
  item: { paddingHorizontal: space.xl, paddingBottom: space.md },
  note: { textAlign: 'center', paddingHorizontal: space.xxl, paddingVertical: space.md },
});
