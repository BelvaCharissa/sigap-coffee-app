import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import Icon from './Icon';
import colors from '../theme/colors';
import { space, radius } from '../theme/layout';

const RUPA = {
  Online: { icon: 'cloud-done-outline', warna: colors.primary, bg: colors.primarySubtle, teks: 'Data terbaru dari server' },
  Cache: { icon: 'time-outline', warna: '#9A6B00', bg: '#FFF6DD', teks: 'Server tidak terjangkau, menampilkan data tersimpan' },
  Sebagian: { icon: 'cloud-offline-outline', warna: '#9A6B00', bg: '#FFF6DD', teks: 'Sebagian data belum terbaru' },
  Bawaan: { icon: 'cloud-offline-outline', warna: colors.danger, bg: '#FDECEC', teks: 'Offline, menampilkan data bawaan aplikasi' },
  Offline: { icon: 'cloud-offline-outline', warna: colors.danger, bg: '#FDECEC', teks: 'Sumber tidak terjangkau dan belum ada data tersimpan' },
};

const jam = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

/**
 * Pita kecil yang jujur soal asal data: Online / Cache (dengan waktunya) / Offline.
 * Disembunyikan bila Online kecuali `tampilkanOnline`.
 */
export default function StatusData({ sumber, waktu, pesan, memuat, onCobaLagi, tampilkanOnline = false, label }) {
  if (memuat) {
    return (
      <View style={[styles.wrap, { backgroundColor: colors.primarySubtle }]}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={[styles.teks, { color: colors.primaryDark }]}>Memuat data…</Text>
      </View>
    );
  }
  const r = RUPA[sumber];
  if (!r || (sumber === 'Online' && !tampilkanOnline)) return null;
  return (
    <TouchableOpacity
      disabled={!onCobaLagi}
      onPress={onCobaLagi}
      style={[styles.wrap, { backgroundColor: r.bg }]}
      accessibilityRole={onCobaLagi ? 'button' : undefined}
      accessibilityLabel={`${label ? `${label}: ` : ''}${r.teks}`}
    >
      <Icon name={r.icon} size={18} color={r.warna} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.teks, { color: r.warna }]}>
          {label ? `${label}: ` : ''}{r.teks}{sumber === 'Cache' && waktu ? ` (${jam(waktu)})` : ''}
        </Text>
        {pesan && sumber !== 'Online' ? <Text style={styles.pesan} numberOfLines={2}>{pesan}</Text> : null}
      </View>
      {onCobaLagi && sumber !== 'Online' ? <Text style={[styles.aksi, { color: r.warna }]}>Coba lagi</Text> : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md },
  teks: { fontSize: 12.5, fontWeight: '700' },
  pesan: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },
  aksi: { fontSize: 12.5, fontWeight: '800' },
});
