// Satu pintu untuk semua ikon: gaya duotone (Phosphor), dipanggil pakai nama yang gampang diingat.
import React from 'react';
import { View } from 'react-native';
import { ArrowClockwise } from 'phosphor-react-native/src/icons/ArrowClockwise';
import { ArrowLeft } from 'phosphor-react-native/src/icons/ArrowLeft';
import { ArrowsLeftRight } from 'phosphor-react-native/src/icons/ArrowsLeftRight';
import { Bag } from 'phosphor-react-native/src/icons/Bag';
import { Bell } from 'phosphor-react-native/src/icons/Bell';
import { BookOpenText } from 'phosphor-react-native/src/icons/BookOpenText';
import { CaretDown } from 'phosphor-react-native/src/icons/CaretDown';
import { CaretRight } from 'phosphor-react-native/src/icons/CaretRight';
import { CaretUp } from 'phosphor-react-native/src/icons/CaretUp';
import { CheckCircle } from 'phosphor-react-native/src/icons/CheckCircle';
import { CheckSquare } from 'phosphor-react-native/src/icons/CheckSquare';
import { CircleIcon as Circle } from 'phosphor-react-native/src/icons/Circle';
import { Clock } from 'phosphor-react-native/src/icons/Clock';
import { CloudCheck } from 'phosphor-react-native/src/icons/CloudCheck';
import { CloudSlash } from 'phosphor-react-native/src/icons/CloudSlash';
import { MaskHappy } from 'phosphor-react-native/src/icons/MaskHappy';
import { PersonSimpleWalk } from 'phosphor-react-native/src/icons/PersonSimpleWalk';
import { Users } from 'phosphor-react-native/src/icons/Users';
import { CloudRain } from 'phosphor-react-native/src/icons/CloudRain';
import { CloudSun } from 'phosphor-react-native/src/icons/CloudSun';
import { Cpu } from 'phosphor-react-native/src/icons/Cpu';
import { Drop } from 'phosphor-react-native/src/icons/Drop';
import { Eye } from 'phosphor-react-native/src/icons/Eye';
import { EyeSlash } from 'phosphor-react-native/src/icons/EyeSlash';
import { FileText } from 'phosphor-react-native/src/icons/FileText';
import { Fire } from 'phosphor-react-native/src/icons/Fire';
import { FirstAidKit } from 'phosphor-react-native/src/icons/FirstAidKit';
import { Footprints } from 'phosphor-react-native/src/icons/Footprints';
import { GoogleLogo } from 'phosphor-react-native/src/icons/GoogleLogo';
import { Graph } from 'phosphor-react-native/src/icons/Graph';
import { HardDrives } from 'phosphor-react-native/src/icons/HardDrives';
import { Heartbeat } from 'phosphor-react-native/src/icons/Heartbeat';
import { Hospital } from 'phosphor-react-native/src/icons/Hospital';
import { House } from 'phosphor-react-native/src/icons/House';
import { MagnifyingGlass } from 'phosphor-react-native/src/icons/MagnifyingGlass';
import { MapPin } from 'phosphor-react-native/src/icons/MapPin';
import { Minus } from 'phosphor-react-native/src/icons/Minus';
import { NavigationArrow } from 'phosphor-react-native/src/icons/NavigationArrow';
import { Phone } from 'phosphor-react-native/src/icons/Phone';
import { Pill } from 'phosphor-react-native/src/icons/Pill';
import { Plus } from 'phosphor-react-native/src/icons/Plus';
import { Question } from 'phosphor-react-native/src/icons/Question';
import { RadioButton } from 'phosphor-react-native/src/icons/RadioButton';
import { ShareNetwork } from 'phosphor-react-native/src/icons/ShareNetwork';
import { ShieldCheck } from 'phosphor-react-native/src/icons/ShieldCheck';
import { SlidersHorizontal } from 'phosphor-react-native/src/icons/SlidersHorizontal';
import { Square } from 'phosphor-react-native/src/icons/Square';
import { Star } from 'phosphor-react-native/src/icons/Star';
import { Stethoscope } from 'phosphor-react-native/src/icons/Stethoscope';
import { UserCircle } from 'phosphor-react-native/src/icons/UserCircle';
import { Warning } from 'phosphor-react-native/src/icons/Warning';
import { WarningCircle } from 'phosphor-react-native/src/icons/WarningCircle';
import { X } from 'phosphor-react-native/src/icons/X';
import { XCircle } from 'phosphor-react-native/src/icons/XCircle';

const MAP = {
  home: House, medkit: FirstAidKit, book: BookOpenText, navigate: NavigationArrow, person: UserCircle,
  medical: Stethoscope, pulse: Heartbeat, pill: Pill, hospital: Hospital,
  rainy: CloudRain, 'partly-sunny': CloudSun, water: Drop,
  search: MagnifyingGlass, 'close-circle': XCircle, close: X, 'arrow-back': ArrowLeft,
  notifications: Bell, options: SlidersHorizontal, location: MapPin, 'location-sharp': MapPin,
  'chevron-forward': CaretRight, 'chevron-up': CaretUp, 'chevron-down': CaretDown,
  'checkmark-circle': CheckCircle, 'help-circle': Question, 'alert-circle': WarningCircle, warning: Warning,
  'share-social': ShareNetwork, 'hardware-chip': Cpu, 'swap-horizontal': ArrowsLeftRight,
  'radio-button-on': RadioButton, 'radio-button-off': Circle, refresh: ArrowClockwise,
  add: Plus, remove: Minus, time: Clock, call: Phone, 'shield-checkmark': ShieldCheck,
  eye: Eye, 'eye-off': EyeSlash, checkbox: CheckSquare, square: Square, 'logo-google': GoogleLogo,
  'bag-handle': Bag, star: Star, server: HardDrives, 'git-network': Graph, 'document-text': FileText,
  footsteps: Footprints, flame: Fire,
  'cloud-done': CloudCheck, 'cloud-offline': CloudSlash, acara: MaskHappy, walk: PersonSimpleWalk, people: Users,
};

const BOLD = ['add', 'remove', 'close', 'arrow-back', 'chevron-forward', 'chevron-up', 'chevron-down', 'logo-google', 'search'];
const FILL = ['radio-button-on', 'checkbox'];

export default function Icon({ name, size = 20, color }) {
  const key = String(name).replace(/-outline$/, '');
  const Glyph = MAP[key] || Circle;
  const weight = BOLD.includes(key) ? 'bold' : FILL.includes(key) ? 'fill' : 'duotone';
  return (
    <View>
      <Glyph size={size} color={color} weight={weight} duotoneOpacity={0.28} />
    </View>
  );
}
