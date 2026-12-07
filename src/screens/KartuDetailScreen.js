import React from 'react';
import { View, Text, StyleSheet, ScrollView, Linking } from 'react-native';
import Icon from '../components/Icon';
import colors from '../theme/colors';
import { space, font } from '../theme/layout';
import { URGENSI } from '../theme/urgensi';
import { PENJELASAN, BAWA_SAAT_PERIKSA } from '../contexts/panduan-siaga/infrastructure/penjelasanKartu';
import { Screen, Header, Card, Button, Tag } from '../components/ui';

export default function KartuDetailScreen({ route, navigation }) {
  const { kartu } = route.params;
  const u = URGENSI[kartu.tingkatUrgensi] || URGENSI.RUMAH;
  const info = PENJELASAN[kartu.id];

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <Header title="Panduan" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={{ gap: space.sm }}>
          <Tag label={u.label} tone={u.tone} icon={u.icon} />
          <Text style={styles.title}>{kartu.judul}</Text>
          <Text style={font.body}>{u.hint}</Text>
          <View style={styles.keluhan}>
            {(kartu.keluhanPemicu || []).map((k) => <Tag key={k} label={k} tone="gray" />)}
          </View>
        </View>

        {info ? (
          <Card style={{ gap: space.sm }}>
            <Text style={font.heading}>Kenali dulu</Text>
            <Text style={[font.body, { color: colors.text }]}>{info.kenali}</Text>
          </Card>
        ) : null}

        <Card style={{ gap: space.md }}>
          <Text style={font.heading}>Yang bisa dilakukan dulu</Text>
          {(kartu.tindakanAwal || []).map((t) => <Row key={t} icon="checkmark-circle" color={colors.primary} text={t} />)}
        </Card>

        <Card style={styles.danger}>
          <Text style={[font.heading, { color: colors.danger }]}>Tanda bahaya, jangan diabaikan</Text>
          {(kartu.tandaBahaya || []).map((t) => <Row key={t} icon="alert-circle" color={colors.danger} text={t} />)}
        </Card>

        {info ? (
          <Card style={{ gap: space.md }}>
            <Text style={font.heading}>Pantau dan catat</Text>
            {info.pantau.map((t) => <Row key={t} icon="time" color={colors.primary} text={t} />)}
          </Card>
        ) : null}

        <Card style={{ gap: space.sm }}>
          <Text style={font.heading}>Kapan harus ke faskes?</Text>
          <Text style={font.body}>{kartu.kapanKeFaskes}</Text>
        </Card>

        <Card style={{ gap: space.md }}>
          <Text style={font.heading}>Bawa ini saat periksa</Text>
          {BAWA_SAAT_PERIKSA.map((t) => <Row key={t} icon="document-text" color={colors.primary} text={t} />)}
        </Card>

        <View style={{ gap: space.xs }}>
          <Text style={font.caption}>Sumber: {kartu.sumberRujukan}</Text>
          <Text style={font.caption}>Terakhir ditinjau {kartu.tanggalTinjau}</Text>
          <Text style={font.caption}>{kartu.disclaimer}</Text>
          <Text style={font.caption}>Bagian "Kenali dulu", "Pantau dan catat", dan "Bawa ini" ditulis tim SIGAP, belum ditinjau tenaga medis.</Text>
        </View>

        {kartu.tingkatUrgensi === 'IGD' ? (
          <Button title="Telepon ambulans 119" icon="call" variant="danger" onPress={() => Linking.openURL('tel:119')} />
        ) : null}
        <Button title="Cari apotek terdekat" icon="medkit-outline" onPress={() => navigation.navigate('MainTabs', { screen: 'Faskes' })} />
      </ScrollView>
    </Screen>
  );
}

function Row({ icon, color, text }) {
  return (
    <View style={styles.row}>
      <Icon name={icon} size={18} color={color} />
      <Text style={[font.body, { flex: 1, color: colors.text }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl, gap: space.lg },
  title: { ...font.title, fontSize: 21, lineHeight: 28 },
  keluhan: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  danger: { gap: space.md, backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
});
