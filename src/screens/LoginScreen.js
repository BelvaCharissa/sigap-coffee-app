import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import Icon from '../components/Icon';
import colors from '../theme/colors';
import Scene from '../components/Scene';
import { space, font } from '../theme/layout';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { Screen, Header, Field, Button, ErrorNote } from '../components/ui';
import { dialog } from '../components/Dialog';
import { validasiLogin } from '../shared/validasi';

export default function LoginScreen({ navigation }) {
  const { login, loginDemo } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(null);
  const [error, setError] = useState('');
  const [ingat, setIngat] = useState(true);

  const enter = () => navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });

  const handleLogin = async () => {
    setError('');
    const salah = validasiLogin({ email, password });
    if (salah) return setError(salah);

    setLoading('form');
    try {
      await login(email.trim(), password, ingat);
      enter();
    } catch (err) {
      setError(err.message);
      setLoading(null);
    }
  };

  // Masuk dengan akun uji yang benar-benar ada di server (token JWT asli, bukan token palsu).
  const demo = async (jenis) => {
    setError('');
    setLoading(jenis);
    try {
      await loginDemo(jenis);
      enter();
    } catch (err) {
      setError(err.message);
      setLoading(null);
    }
  };

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <Header title="" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Scene height={185} style={styles.art} />
          <Text style={styles.title}>Masuk</Text>
          <Text style={styles.subtitle}>Senang ketemu lagi. Semoga kamu sehat, ya.</Text>

          <ErrorNote message={error} />

          <Field label="Email" value={email} onChangeText={setEmail} placeholder="nama@email.com" autoCapitalize="none" keyboardType="email-address" />
          <Field
            label="Kata sandi"
            value={password}
            onChangeText={setPassword}
            placeholder="Minimal 6 karakter"
            secureTextEntry={!showPassword}
            onSubmitEditing={handleLogin}
            right={
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} hitSlop={10} accessibilityLabel="Tampilkan kata sandi">
                <Icon name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.primary} />
              </TouchableOpacity>
            }
          />

          <View style={styles.options}>
            <TouchableOpacity style={styles.remember} onPress={() => setIngat(!ingat)} accessibilityState={{ checked: ingat }}>
              <Icon name={ingat ? 'checkbox' : 'square-outline'} size={20} color={colors.primary} />
              <Text style={font.caption}>Ingat saya</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => dialog.show('Lupa kata sandi?', 'Reset kata sandi belum tersedia. Untuk sementara pakai akun demo di bawah atau hubungi admin.')}>
              <Text style={styles.link}>Lupa sandi?</Text>
            </TouchableOpacity>
          </View>

          <Button title="Masuk" onPress={handleLogin} loading={loading === 'form'} disabled={!!loading} />

          <View style={styles.divider}>
            <View style={styles.line} />
            <Text style={font.caption}>masuk dengan akun uji</Text>
            <View style={styles.line} />
          </View>

          <View style={styles.demoRow}>
            <Button title="Warga" icon="person-outline" variant="outline" loading={loading === 'warga'} disabled={!!loading} onPress={() => demo('warga')} style={{ flex: 1 }} />
            <Button title="Apoteker" icon="shield-checkmark-outline" variant="outline" loading={loading === 'mitra'} disabled={!!loading} onPress={() => demo('mitra')} style={{ flex: 1 }} />
          </View>

          <TouchableOpacity style={styles.switch} onPress={() => navigation.navigate('Register')}>
            <Text style={font.body}>Belum punya akun? <Text style={styles.link}>Daftar</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg },
  art: { borderRadius: 24 },
  title: { ...font.title, color: colors.primary, textAlign: 'center' },
  subtitle: { ...font.body, textAlign: 'center', marginTop: -space.md },
  options: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  remember: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  demoRow: { flexDirection: 'row', gap: space.md },
  switch: { alignItems: 'center', paddingVertical: space.sm },
  link: { color: colors.primary, fontWeight: '700' },
});
