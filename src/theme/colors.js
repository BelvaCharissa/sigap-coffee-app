// Palet SIGAP: hijau sebagai warna utama, ditemani aksen supaya tidak datar.
// Merah hanya untuk hal gawat (banjir, stok habis, IGD).
export const colors = {
  primary: '#1F8A5F',
  primaryDark: '#145C43',
  primaryMuted: '#58B88C',
  primaryPastel: '#DBF3E8',
  primarySubtle: '#F1F9F6',

  background: '#FFFFFF',
  card: '#FFFFFF',
  border: '#E3EEE9',

  text: '#152E26',
  textSecondary: '#4F665D',
  textTertiary: '#768B83',
  textLight: '#FFFFFF',

  danger: '#C93434',
  dangerBg: '#FDF0F0',
  dangerBorder: '#F2C4C4',

  warning: '#93610A',
  warningBg: '#FDF5E4',

  shadow: '#12372A',
};

// Semua gradasi dikumpulkan di sini (dipakai bersama LinearGradient).
export const gradients = {
  brand: ['#2BA876', '#157A6E'],          // tombol & pilihan aktif
  hero: ['#0F5A4A', '#1F8A5F', '#5CC29A'], // layar pembuka
  header: ['#2E9E6B', '#6DC08C'],         // header halaman
  teal: ['#2BB3A3', '#157A8C'],
  gold: ['#FFC453', '#F08C3A'],
  violet: ['#9A8CEB', '#6757C4'],
  event: ['#1C7C6C', '#2A6F97'],
  sky: ['#E3F3FC', '#EAF8F1'],
  mint: ['#E2F7EC', '#F6FDF9'],
  blue: ['#E2F1FB', '#F6FBFE'],
  amber: ['#FFF1D6', '#FFFAF0'],
  lilac: ['#EEEBFC', '#FAF9FF'],
  coral: ['#FDE7E4', '#FFF7F6'],
};

export default colors;
