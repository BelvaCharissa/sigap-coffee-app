import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import colors from '../theme/colors';
import { space, shadow } from '../theme/layout';
import Scene from '../components/Scene';
import Art from '../components/Art';
import { Button, Fill } from '../components/ui';

export default function LandingScreen({ navigation }) {
  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <Scene height="52%" />
      <SafeAreaView style={styles.sheet} edges={['bottom']}>
        <View style={styles.badge}>
          <Fill />
          <Art name="jantung" size={56} shadow={false} />
        </View>
        <View style={styles.center}>
          <Text style={styles.name}>SIGAP</Text>
          <Text style={styles.tagline}>Obat ada di mana, lewat jalan mana,{'\n'}dan kapan harus ke IGD.</Text>
        </View>
        <View style={styles.bottom}>
          <Button title="Masuk" onPress={() => navigation.navigate('Login')} />
          <Button title="Buat akun baru" variant="outline" onPress={() => navigation.navigate('Register')} />
          <TouchableOpacity style={styles.link} onPress={() => navigation.replace('MainTabs')}>
            <Text style={styles.linkText}>Lihat-lihat dulu tanpa akun</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  sheet: {
    flex: 1, marginTop: -32, borderTopLeftRadius: 36, borderTopRightRadius: 36,
    backgroundColor: colors.background, paddingHorizontal: space.xl,
  },
  badge: {
    alignSelf: 'center', marginTop: -44, width: 88, height: 88, borderRadius: 28, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: colors.background, ...shadow,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 32, fontWeight: '800', color: colors.primaryDark, letterSpacing: 3 },
  tagline: { fontSize: 14, lineHeight: 22, color: colors.textSecondary, textAlign: 'center', marginTop: space.sm },
  bottom: { gap: space.md, paddingBottom: space.lg },
  link: { alignItems: 'center', paddingVertical: space.xs },
  linkText: { fontSize: 13, fontWeight: '700', color: colors.primary },
});
