import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Icon from './Icon';
import colors from '../theme/colors';
import { space, radius, font } from '../theme/layout';
import { URGENSI } from '../theme/urgensi';
import { Card, Tag } from './ui';

export default function KartuSiagaCard({ kartu, onPress }) {
  const u = URGENSI[kartu.tingkatUrgensi] || URGENSI.RUMAH;
  const gawat = u.tone === 'red';
  const [buka, setBuka] = useState(false);
  return (
    <Card onPress={onPress} style={{ gap: space.md }}>
      <View style={styles.card}>
      <View style={[styles.icon, gawat && { backgroundColor: colors.dangerBg }]}>
        <Icon name={u.icon} size={24} color={gawat ? colors.danger : colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={styles.title}>{kartu.judul}</Text>
        <Tag label={u.label} tone={u.tone} />
      </View>
      <Icon name="chevron-forward" size={18} color={colors.textTertiary} />
      </View>
      <TouchableOpacity onPress={() => setBuka(!buka)} hitSlop={8}>
        <Text style={styles.peek}>{buka ? 'Tutup tanda bahaya' : 'Intip tanda bahaya'}</Text>
      </TouchableOpacity>
      {buka ? (kartu.tandaBahaya || []).map((t) => <Text key={t} style={font.caption}>• {t}</Text>) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.primaryPastel, alignItems: 'center', justifyContent: 'center' },
  peek: { fontSize: 12.5, fontWeight: '700', color: colors.primary },
  title: { ...font.heading, fontSize: 14.5, lineHeight: 20 },
});
