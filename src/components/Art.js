// Ilustrasi kecil buatan sendiri, berwarna dan berlapis, untuk menu dan kartu.
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect, G } from 'react-native-svg';

const Shadow = () => <Ellipse cx="32" cy="58" rx="20" ry="3.5" fill="#173026" opacity="0.10" />;

const Bangunan = ({ dinding, atap }) => (
  <G>
    <Rect x="11" y="24" width="42" height="33" rx="5" fill="#FFFFFF" />
    <Rect x="11" y="24" width="42" height="33" rx="5" fill={dinding} opacity="0.35" />
    <Path d="M7 26 L32 8 L57 26 Q58 30 54 30 L10 30 Q6 30 7 26 Z" fill={atap} />
    <Circle cx="32" cy="22" r="7" fill="#FFFFFF" />
    <Path d="M30.4 18 h3.2 v2.4 H36 v3.2 h-2.4 V26 h-3.2 v-2.4 H28 v-3.2 h2.4 Z" fill="#E4605A" />
    <Rect x="26" y="40" width="12" height="17" rx="3" fill={atap} />
    <Rect x="15" y="37" width="8" height="8" rx="2" fill="#FFFFFF" />
    <Rect x="41" y="37" width="8" height="8" rx="2" fill="#FFFFFF" />
  </G>
);

const ART = {
  obat: (
    <G>
      <Rect x="14" y="7" width="26" height="10" rx="3" fill="#1F6F4E" />
      <Rect x="11" y="15" width="32" height="42" rx="8" fill="#3FAE7C" />
      <Rect x="15" y="19" width="5" height="34" rx="2.5" fill="#FFFFFF" opacity="0.28" />
      <Rect x="11" y="27" width="32" height="19" fill="#FFFFFF" />
      <Path d="M24.5 30 h5 v4 h4 v5 h-4 v4 h-5 v-4 h-4 v-5 h4 Z" fill="#E4605A" />
      <G rotation="35" origin="46, 44">
        <Rect x="39" y="31" width="14" height="26" rx="7" fill="#FFC453" />
        <Path d="M39 44 h14 v6 a7 7 0 0 1 -14 0 Z" fill="#FF8A65" />
        <Rect x="42" y="35" width="3" height="9" rx="1.5" fill="#FFFFFF" opacity="0.55" />
      </G>
    </G>
  ),
  rute: (
    <G>
      <Path d="M6 22 L22 16 L42 22 L58 16 V50 L42 56 L22 50 L6 56 Z" fill="#CDEBDD" />
      <Path d="M22 16 L42 22 V56 L22 50 Z" fill="#A9DCC4" />
      <Path d="M12 47 C22 38 28 48 36 40 S46 34 46 30" stroke="#1F7FB8" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="1 7" fill="none" />
      <Path d="M45 4 C37 4 32 10 32 16.5 C32 25 45 36 45 36 C45 36 58 25 58 16.5 C58 10 53 4 45 4 Z" fill="#F26B5B" />
      <Circle cx="45" cy="16.5" r="5.5" fill="#FFFFFF" />
      <Circle cx="12" cy="47" r="4.5" fill="#1F7FB8" />
    </G>
  ),
  panduan: (
    <G>
      <Path d="M5 17 Q19 10 32 18 Q45 10 59 17 V53 Q45 47 32 55 Q19 47 5 53 Z" fill="#F2A93B" />
      <Path d="M9 15 Q20 9 32 18 V50 Q20 42 9 47 Z" fill="#FFFFFF" />
      <Path d="M55 15 Q44 9 32 18 V50 Q44 42 55 47 Z" fill="#FFF3DA" />
      <Path d="M14 23 Q20 21 27 25 M14 30 Q20 28 27 32 M14 37 Q20 35 27 39" stroke="#C9D8CF" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <Path d="M41 22 h5 v5 h5 v5 h-5 v5 h-5 v-5 h-5 v-5 h5 Z" fill="#E4605A" />
    </G>
  ),
  akun: (
    <G>
      <Circle cx="32" cy="31" r="26" fill="#DCD6F7" />
      <Path d="M13 49 C16 37 24 34 32 34 C40 34 48 37 51 49 C46 54 39 57 32 57 C25 57 18 54 13 49 Z" fill="#6C63C9" />
      <Circle cx="32" cy="23" r="11" fill="#FFCFA8" />
      <Path d="M20 24 C19 12 27 8 33 9 C41 9 46 15 44 25 C40 23 37 20 35 16 C32 21 26 23 20 24 Z" fill="#4A3B35" />
      <Circle cx="48" cy="47" r="9" fill="#3FAE7C" />
      <Path d="M44 47 l3 3 l5 -6" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </G>
  ),
  hujan: (
    <G>
      <Circle cx="44" cy="20" r="11" fill="#FFC453" />
      <Path d="M18 40 a11 11 0 0 1 1 -22 a14 14 0 0 1 26 4 a9 9 0 0 1 1 18 Z" fill="#FFFFFF" />
      <Path d="M20 45 l-3 8 M32 45 l-3 8 M44 45 l-3 8" stroke="#2C9BD6" strokeWidth="4" strokeLinecap="round" />
    </G>
  ),
  cerah: (
    <G>
      <Circle cx="38" cy="23" r="15" fill="#FFC453" />
      <Path d="M18 48 a11 11 0 0 1 1 -22 a14 14 0 0 1 26 4 a9 9 0 0 1 1 18 Z" fill="#FFFFFF" />
    </G>
  ),
  apotek: <Bangunan dinding="#BFE8D4" atap="#2F9E6E" />,
  klinik: <Bangunan dinding="#BFE0F5" atap="#2C8FC4" />,
  puskesmas: <Bangunan dinding="#FFE4B0" atap="#E59A2B" />,
  rs: <Bangunan dinding="#FAD0CC" atap="#D9544D" />,
  jantung: (
    <G>
      <Path d="M32 55 C15 43 5 33 5 21 C5 13 11 8 19 8 C25 8 29 11 32 16 C35 11 39 8 45 8 C53 8 59 13 59 21 C59 33 49 43 32 55 Z" fill="#FFFFFF" />
      <Path d="M10 30 H21 L26 20 L33 40 L39 27 L43 30 H54" stroke="#1F8A5F" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </G>
  ),
};

export default function Art({ name, size = 56, shadow = true }) {
  return (
    <View>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        {shadow ? <Shadow /> : null}
        {ART[name] || ART.apotek}
      </Svg>
    </View>
  );
}
