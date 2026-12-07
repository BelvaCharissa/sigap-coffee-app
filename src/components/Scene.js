// Pemandangan: perbukitan, sungai, dan klinik kecil. Dipakai di pembuka, masuk, dan kartu acara.
import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient as Grad, Stop, Rect, Circle, Path, G } from 'react-native-svg';

const Pohon = ({ x, y, s = 1, warna = '#1C7A55' }) => (
  <G transform={`translate(${x} ${y}) scale(${s})`}>
    <Rect x="-2" y="0" width="4" height="12" rx="2" fill="#7A5A44" />
    <Path d="M0 -34 L13 -8 H-13 Z" fill={warna} />
    <Path d="M0 -22 L16 5 H-16 Z" fill={warna} />
  </G>
);

export default function Scene({ height = 240, style }) {
  return (
    <View style={[{ height, width: '100%', overflow: 'hidden' }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 360 240" preserveAspectRatio="xMidYMax slice">
        <Defs>
          <Grad id="langit" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#BFE6F5" />
            <Stop offset="1" stopColor="#FFF3DC" />
          </Grad>
          <Grad id="sungai" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#A5E0EC" />
            <Stop offset="1" stopColor="#3FA7C9" />
          </Grad>
        </Defs>
        <Rect width="360" height="240" fill="url(#langit)" />
        <Circle cx="248" cy="52" r="26" fill="#FFD36B" />
        <Circle cx="248" cy="52" r="38" fill="#FFD36B" opacity="0.25" />
        <Path d="M92 52 a14 14 0 0 1 26 -6 a11 11 0 0 1 18 6 Z M168 34 a11 11 0 0 1 20 -4 a9 9 0 0 1 14 4 Z" fill="#FFFFFF" />
        <Path d="M-10 150 L70 70 L130 132 L205 58 L300 140 L370 96 V240 H-10 Z" fill="#9AD3BC" />
        <Path d="M-10 164 Q70 104 160 152 T370 138 V240 H-10 Z" fill="#5CBB90" />
        <Path d="M-10 188 Q90 148 190 184 T370 176 V240 H-10 Z" fill="#2F9E6E" />
        <Path d="M196 172 C170 190 232 200 186 214 C150 224 150 232 138 240 H262 C250 226 258 220 240 212 C214 200 232 186 206 172 Z" fill="url(#sungai)" />
        <G transform="translate(210 146)">
          <Rect x="0" y="16" width="62" height="38" rx="4" fill="#FFFFFF" />
          <Path d="M-6 20 L31 -6 L68 20 Z" fill="#E4605A" />
          <Circle cx="31" cy="12" r="7" fill="#FFFFFF" />
          <Path d="M29.4 8 h3.2 v2.4 H35 v3.2 h-2.4 V16 h-3.2 v-2.4 H27 v-3.2 h2.4 Z" fill="#E4605A" />
          <Rect x="25" y="34" width="12" height="20" rx="2" fill="#2F9E6E" />
          <Rect x="8" y="28" width="11" height="11" rx="2" fill="#BFE0F5" />
          <Rect x="43" y="28" width="11" height="11" rx="2" fill="#BFE0F5" />
        </G>
        <Pohon x={96} y={190} s={1.4} warna="#145C43" />
        <Pohon x={122} y={204} s={1} />
        <Pohon x={34} y={196} s={1.2} />
        <Pohon x={146} y={180} s={0.8} warna="#145C43" />
        <Pohon x={346} y={196} s={1.2} warna="#145C43" />
        <Pohon x={284} y={208} s={0.9} />
        <Circle cx="120" cy="218" r="9" fill="#145C43" />
        <Circle cx="292" cy="222" r="12" fill="#1C7A55" />
      </Svg>
    </View>
  );
}
