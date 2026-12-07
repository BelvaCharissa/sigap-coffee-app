import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import Icon from '../components/Icon';
import colors from '../theme/colors';
import { space, radius, font } from '../theme/layout';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { Screen, Header, Field, Button, ErrorNote } from '../components/ui';

const ROLES = [
  { key: 'Warga', icon: 'person-outline', title: 'Warga', desc: 'Cari obat & lapor kondisi' },
  { key: 'Mitra', icon: 'medical-outline', title: 'Apoteker', desc: 'Kelola stok & pesanan' },
];

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [form, setForm] = useState({ nama: '', email: '', password: '', ulangi: '', role: 'Warga' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const handleRegister = async () => {
    setError('');
    const { nama, email, password, ulangi, role } = form;
    if (!nama.trim()) return setError('Namamu belum diisi.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Cek lagi emailnya, formatnya belum pas.');
    if (password.length < 6) return setError('Kata sandi minimal 6 karakter.');
    if (password !== ulangi) return setError('Dua kata sandinya belum sama.');

    setLoading(true);
    try {
      await register({ nama: nama.trim(), email: email.trim(), password, role });
      navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <Header title="Daftar" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <ErrorNote message={error} />
          <Field label="Nama lengkap" value={form.nama} onChangeText={set('nama')} placeholder="Nama kamu" />
          <Field label="Email" value={form.email} onChangeText={set('email')} placeholder="nama@email.com" autoCapitalize="none" keyboardType="email-address" />
          <Field label="Kata sandi" value={form.password} onChangeText={set('password')} placeholder="Minimal 6 karakter" secureTextEntry />
          <Field label="Ulangi kata sandi" value={form.ulangi} onChangeText={set('ulangi')} placeholder="Ketik sekali lagi" secureTextEntry />

          <View style={{ gap: 6 }}>
            <Text style={font.label}>Kamu daftar sebagai</Text>
            <View style={styles.roles}>
              {ROLES.map((r) => {
                const active = form.role === r.key;
                return (
                  <TouchableOpacity key={r.key} style={[styles.role, active && styles.roleActive]} onPress={() => set('role')(r.key)} accessibilityState={{ selected: active }}>
                    <Icon name={r.icon} size={24} color={colors.primary} />
                    <Text style={font.heading}>{r.title}</Text>
                    <Text style={[font.caption, { textAlign: 'center' }]}>{r.desc}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Button title="Daftar" onPress={handleRegister} loading={loading} />

          <TouchableOpacity style={styles.switch} onPress={() => navigation.navigate('Login')}>
            <Text style={font.body}>Sudah punya akun? <Text style={styles.link}>Masuk</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl, gap: space.lg },
  roles: { flexDirection: 'row', gap: space.md },
  role: { flex: 1, alignItems: 'center', gap: space.xs, padding: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border },
  roleActive: { borderColor: colors.primary, backgroundColor: colors.primarySubtle },
  switch: { alignItems: 'center', paddingVertical: space.sm },
  link: { color: colors.primary, fontWeight: '700' },
});
