import colors from './colors';

// Satu skala jarak dipakai di semua layar (kelipatan 4).
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 14, lg: 18, pill: 999 };

export const font = {
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  heading: { fontSize: 16, fontWeight: '700', color: colors.text },
  body: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  label: { fontSize: 13, fontWeight: '600', color: colors.text },
  caption: { fontSize: 12, lineHeight: 17, color: colors.textTertiary },
};

export const shadow = {
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.07,
  shadowRadius: 10,
  elevation: 2,
};
