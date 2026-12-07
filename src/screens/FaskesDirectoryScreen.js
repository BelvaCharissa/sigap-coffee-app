import React, { useState, useReducer } from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import Icon from '../components/Icon';
import colors from '../theme/colors';
import { space, font } from '../theme/layout';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { direktoriFaskesService } from '../contexts/direktori-faskes/application/DirektoriFaskesService';
import { ketersediaanObatService } from '../contexts/ketersediaan-obat/application/KetersediaanObatService';
import FaskesCard from '../components/FaskesCard';
import ModalTambahFaskes from '../components/ModalTambahFaskes';
import { Screen, Header, IconButton, SearchBar, Chips } from '../components/ui';

const KATEGORI = ['Semua', 'Apotek', 'Klinik', 'Puskesmas', 'Rumah Sakit'].map((k) => ({ key: k, label: k }));

export default function FaskesDirectoryScreen({ navigation }) {
  const { currentUser } = useAuth();
  const [query, setQuery] = useState('');
  const [kategori, setKategori] = useState('Semua');
  const katalog = ketersediaanObatService.getKatalog();
  const [obatId, setObatId] = useState(katalog[0].id);
  const [adding, setAdding] = useState(false);
  const [, refresh] = useReducer((n) => n + 1, 0);

  const obat = ketersediaanObatService.getObatById(obatId);
  const list = direktoriFaskesService.search(query, kategori).sort((a, b) => a.jarakKm - b.jarakKm);

  const header = (
    <View style={styles.top}>
      <SearchBar value={query} onChangeText={setQuery} placeholder="Nama tempat atau jalan" style={styles.pad} />
      <Text style={styles.label}>Obat yang kamu cari</Text>
      <Chips options={katalog.map((o) => ({ key: o.id, label: o.nama.replace(/\s\d.*$/, '') }))} value={obatId} onChange={setObatId} />
      <Text style={styles.label}>Jenis tempat</Text>
      <Chips options={KATEGORI} value={kategori} onChange={setKategori} />
      <Text style={[font.caption, styles.pad]}>{list.length} tempat, diurutkan dari yang terdekat</Text>
    </View>
  );

  return (
    <Screen>
      <Header
        title="Cari obat"
        onBack={() => navigation.navigate('Beranda')}
        right={currentUser?.role === 'Admin' ? <IconButton icon="add" label="Tambah faskes" onPress={() => setAdding(true)} /> : null}
      />
      <FlatList
        data={list}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="search-outline" size={40} color={colors.primaryMuted} />
            <Text style={font.heading}>Belum ketemu</Text>
            <Text style={[font.body, { textAlign: 'center' }]}>Coba nama lain, atau pilih jenis tempat "Semua".</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.item}>
            <FaskesCard
              faskes={item}
              obatName={obat.nama}
              stokInfo={ketersediaanObatService.getStokFaskes(item.id, obatId)}
              onPressDetail={() => navigation.navigate('FaskesDetail', { faskes: item })}
              onPressRoute={() => navigation.navigate('Rute', { targetFaskes: item })}
            />
          </View>
        )}
      />
      <ModalTambahFaskes visible={adding} onClose={() => setAdding(false)} onSuccess={refresh} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: space.md, paddingTop: space.sm, paddingBottom: space.md },
  pad: { marginHorizontal: space.xl },
  label: { ...font.label, marginHorizontal: space.xl },
  list: { paddingBottom: space.xl },
  item: { paddingHorizontal: space.xl, paddingBottom: space.md },
  empty: { alignItems: 'center', gap: space.sm, padding: space.xxl },
});
