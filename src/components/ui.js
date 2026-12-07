import React from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator,
  Modal, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import { LinearGradient } from 'expo-linear-gradient';
import colors, { gradients } from '../theme/colors';
import { space, radius, font, shadow } from '../theme/layout';

// Lapisan gradasi di belakang isi tombol.
export function Fill({ colors: c = gradients.brand, style }) {
  return <LinearGradient colors={c} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, style]} />;
}

export function Screen({ children, edges = ['top', 'left', 'right'], style }) {
  return (
    <SafeAreaView style={[styles.screen, style]} edges={edges.filter((e) => e !== 'top')}>
      {children}
    </SafeAreaView>
  );
}

// Header hijau melengkung. Tanpa judul (halaman masuk) tampil polos.
export function Header({ title, onBack, right }) {
  const insets = useSafeAreaInsets();
  const hijau = Boolean(title);
  const tint = hijau ? colors.textLight : colors.primary;
  return (
    <View style={[hijau && styles.headerGreen, { paddingTop: insets.top }]}>
      {hijau ? <Fill colors={gradients.header} /> : null}
      <View style={styles.header}>
        <View style={styles.headerSide}>
          {onBack ? <IconButton icon="arrow-back" onPress={onBack} label="Kembali" color={tint} /> : null}
        </View>
        <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
        <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>
          {right ? React.cloneElement(right, { color: tint }) : null}
        </View>
      </View>
    </View>
  );
}

export function IconButton({ icon, onPress, label, color = colors.primary, filled = false, style }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.iconButton, filled && styles.iconButtonFilled, style]}
      hitSlop={8}
    >
      <Icon name={icon} size={20} color={filled ? colors.textLight : color} />
    </TouchableOpacity>
  );
}

export function Button({ title, onPress, icon, variant = 'solid', size = 'md', loading, disabled, style }) {
  const solid = variant === 'solid' || variant === 'danger';
  const tint = solid ? colors.textLight : colors.primary;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      accessibilityRole="button"
      style={[
        styles.button,
        size === 'sm' && styles.buttonSm,
        variant === 'solid' && styles.buttonSolid,
        variant === 'danger' && styles.buttonDanger,
        variant === 'outline' && styles.buttonOutline,
        variant === 'soft' && styles.buttonSoft,
        (disabled || loading) && { opacity: 0.6 },
        style,
      ]}
    >
      {variant === 'solid' ? <Fill /> : null}
      {loading ? (
        <ActivityIndicator color={tint} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={size === 'sm' ? 15 : 18} color={tint} /> : null}
          <Text style={[styles.buttonText, size === 'sm' && styles.buttonTextSm, { color: tint }]}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

export function Field({ label, right, style, multiline, ...props }) {
  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={font.label}>{label}</Text> : null}
      <View style={[styles.inputBox, multiline && styles.inputBoxMultiline]}>
        <TextInput
          style={[styles.input, multiline && styles.inputMultiline]}
          placeholderTextColor={colors.textTertiary}
          multiline={multiline}
          accessibilityLabel={label}
          {...props}
        />
        {right}
      </View>
    </View>
  );
}

export function SearchBar({ value, onChangeText, placeholder, style }) {
  return (
    <View style={[styles.search, style]}>
      <Icon name="search" size={18} color={colors.primary} />
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        accessibilityLabel={placeholder}
      />
      {value ? (
        <TouchableOpacity onPress={() => onChangeText('')} hitSlop={10} accessibilityLabel="Hapus pencarian">
          <Icon name="close-circle" size={18} color={colors.textTertiary} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// Deretan pilihan yang bisa digeser ke samping.
export function Chips({ options, value, onChange, style }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[{ flexGrow: 0 }, style]}
      contentContainerStyle={styles.chips}
    >
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <TouchableOpacity
            key={opt.key}
            onPress={() => onChange(opt.key)}
            style={[styles.chip, active && styles.chipActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            {active ? <Fill /> : null}
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export function Card({ children, style, onPress }) {
  const Wrap = onPress ? TouchableOpacity : View;
  return (
    <Wrap style={[styles.card, style]} onPress={onPress} activeOpacity={0.85}>
      {children}
    </Wrap>
  );
}

export function Tag({ label, tone = 'green', icon }) {
  const tones = {
    green: [colors.primaryPastel, colors.primaryDark],
    red: [colors.dangerBg, colors.danger],
    amber: [colors.warningBg, colors.warning],
    gray: ['#EFF3F1', colors.textSecondary],
  };
  const [bg, fg] = tones[tone];
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={12} color={fg} /> : null}
      <Text style={[styles.tagText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function SectionTitle({ title, action, onAction }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={font.heading}>{title}</Text>
      {action ? (
        <TouchableOpacity onPress={onAction} hitSlop={10}>
          <Text style={styles.sectionAction}>{action}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// Panel yang muncul dari bawah, dipakai semua form.
export function Sheet({ visible, onClose, title, subtitle, children }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetOverlay}
      >
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sheetTitle}>{title}</Text>
              {subtitle ? <Text style={font.caption}>{subtitle}</Text> : null}
            </View>
            <IconButton icon="close" onPress={onClose} label="Tutup" />
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: space.lg, paddingBottom: space.xl + insets.bottom }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ErrorNote({ message }) {
  if (!message) return null;
  return (
    <View style={styles.errorNote} accessibilityRole="alert">
      <Icon name="alert-circle" size={18} color={colors.danger} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  headerGreen: { borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden', paddingBottom: space.sm, marginBottom: space.md },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, height: 56, gap: space.sm },
  headerSide: { width: 44, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '800', color: colors.textLight },
  iconButton: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  iconButtonFilled: { backgroundColor: colors.primary, ...shadow },

  button: {
    minHeight: 50, borderRadius: radius.md, paddingHorizontal: space.lg,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, overflow: 'hidden',
  },
  buttonSm: { minHeight: 36, borderRadius: radius.sm, paddingHorizontal: space.md, gap: 6 },
  buttonSolid: { backgroundColor: colors.primary },
  buttonDanger: { backgroundColor: colors.danger },
  buttonOutline: { borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.background },
  buttonSoft: { backgroundColor: colors.primaryPastel },
  buttonText: { fontSize: 15, fontWeight: '700' },
  buttonTextSm: { fontSize: 12.5 },

  field: { gap: 6 },
  inputBox: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 50,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: space.lg, backgroundColor: colors.background,
  },
  inputBoxMultiline: { alignItems: 'flex-start', paddingVertical: space.md },
  input: { flex: 1, fontSize: 14, color: colors.text, paddingVertical: 0, outlineStyle: 'none' },
  inputMultiline: { minHeight: 60, textAlignVertical: 'top' },

  search: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 48,
    borderRadius: radius.pill, paddingHorizontal: space.lg, backgroundColor: colors.background,
    borderWidth: 1, borderColor: colors.border, ...shadow,
  },

  chips: { gap: space.sm, paddingHorizontal: space.xl },
  chip: {
    height: 36, paddingHorizontal: space.lg, borderRadius: radius.pill, justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, overflow: 'hidden',
  },
  chipActive: { borderColor: 'transparent' },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  chipTextActive: { color: colors.textLight },

  card: {
    backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg,
    borderWidth: 1, borderColor: colors.border, ...shadow,
  },
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill,
  },
  tagText: { fontSize: 11.5, fontWeight: '700' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionAction: { fontSize: 13, fontWeight: '700', color: colors.primary },

  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15, 40, 28, 0.45)' },
  sheet: {
    width: '100%', maxWidth: 420, alignSelf: 'center', maxHeight: '90%',
    backgroundColor: colors.background, paddingHorizontal: space.xl, paddingTop: space.lg,
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.lg },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.text },

  errorNote: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm,
    backgroundColor: colors.dangerBg, padding: space.md, borderRadius: radius.md,
  },
  errorText: { flex: 1, fontSize: 13, color: colors.danger },
});
