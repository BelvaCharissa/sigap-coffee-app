import React from 'react';
import { View, Platform, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/contexts/akun-mitra/application/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import { DialogHost } from './src/components/Dialog';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        {/* Di browser, tampilkan selebar HP biar proporsinya sama */}
        <View style={styles.backdrop}>
          <View style={styles.phone}>
            <AppNavigator />
          </View>
        </View>
        <DialogHost />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: Platform.OS === 'web' ? '#E4EFE9' : '#FFFFFF' },
  phone: { flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 420 : undefined, alignSelf: 'center' },
});
