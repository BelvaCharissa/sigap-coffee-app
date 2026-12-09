import React, { useEffect } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import colors, { gradients } from '../theme/colors';

import LandingScreen from '../screens/LandingScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import HomeScreen from '../screens/HomeScreen';
import FaskesDirectoryScreen from '../screens/FaskesDirectoryScreen';
import SafeRouteScreen from '../screens/SafeRouteScreen';
import KartuSiagaScreen from '../screens/KartuSiagaScreen';
import ProfileScreen from '../screens/ProfileScreen';
import FaskesDetailScreen from '../screens/FaskesDetailScreen';
import KartuDetailScreen from '../screens/KartuDetailScreen';
import JelajahScreen from '../screens/JelajahScreen';
import { useAuth } from '../contexts/akun-mitra/application/AuthContext';
import { eventBus } from '../shared/EventBus';
import { dialog } from '../components/Dialog';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Urutan tab: "Obat" sengaja di tengah karena paling sering dipakai.
const TABS = [
  { name: 'Beranda', component: HomeScreen, icon: 'home', label: 'Beranda' },
  { name: 'Edukasi', component: KartuSiagaScreen, icon: 'book', label: 'Panduan' },
  { name: 'Faskes', component: FaskesDirectoryScreen, icon: 'medkit', label: 'Cari obat', tengah: true },
  { name: 'Rute', component: SafeRouteScreen, icon: 'navigate', label: 'Rute' },
  { name: 'Profil', component: ProfileScreen, icon: 'person', label: 'Profil' },
];

function TabBar({ state, navigation }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.wrap}>
      <LinearGradient
        colors={gradients.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.bar, { paddingBottom: 8 + insets.bottom }]}
      >
        {state.routes.map((route, i) => {
          const tab = TABS.find((t) => t.name === route.name);
          const aktif = state.index === i;
          return (
            <TouchableOpacity
              key={route.key}
              style={styles.item}
              onPress={() => navigation.navigate(route.name)}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: aktif }}
            >
              {tab.tengah ? (
                <View style={styles.fab}>
                  <View style={styles.fabInner}>
                    <LinearGradient colors={gradients.brand} style={StyleSheet.absoluteFill} />
                    <Icon name={tab.icon} size={28} color={colors.textLight} />
                  </View>
                </View>
              ) : (
                <View style={[styles.tabIcon, aktif && styles.tabIconActive]}>
                  <Icon name={tab.icon} size={22} color={aktif ? colors.primaryDark : colors.textLight} />
                </View>
              )}
              <Text style={[styles.label, aktif && styles.labelActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </LinearGradient>
    </View>
  );
}

function MainTabNavigator() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      {TABS.map((t) => (
        <Tab.Screen key={t.name} name={t.name} component={t.component} />
      ))}
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.background },
  bar: { flexDirection: 'row', alignItems: 'flex-end', paddingTop: 8, paddingHorizontal: 8, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  item: { flex: 1, alignItems: 'center', gap: 3 },
  tabIcon: { width: 44, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tabIconActive: { backgroundColor: colors.textLight },
  fab: { marginTop: -34, width: 68, height: 68, borderRadius: 34, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  fabInner: { width: 56, height: 56, borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 10.5, fontWeight: '600', color: 'rgba(255,255,255,0.9)' },
  labelActive: { fontWeight: '800', color: colors.textLight },
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.background },
  splashText: { fontSize: 14, fontWeight: '600', color: colors.primaryDark },
});

const navRef = createNavigationContainerRef();

export default function AppNavigator() {
  const { memulihkan, isAuthenticated } = useAuth();

  // Token kedaluwarsa / dicabut di server: kembali ke layar masuk.
  useEffect(
    () =>
      eventBus.subscribe('SesiBerakhir', () => {
        if (navRef.isReady()) navRef.reset({ index: 1, routes: [{ name: 'Landing' }, { name: 'Login' }] });
        dialog.show('Sesi berakhir', 'Silakan masuk lagi untuk melanjutkan.');
      }),
    []
  );

  if (memulihkan) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.splashText}>Menyiapkan SIGAP…</Text>
      </View>
    );
  }

  return (
    <NavigationContainer ref={navRef}>
      <Stack.Navigator initialRouteName={isAuthenticated ? 'MainTabs' : 'Landing'} screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen name="Landing" component={LandingScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="MainTabs" component={MainTabNavigator} />
        <Stack.Screen name="FaskesDetail" component={FaskesDetailScreen} />
        <Stack.Screen name="KartuDetail" component={KartuDetailScreen} />
        <Stack.Screen name="Jelajah" component={JelajahScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
