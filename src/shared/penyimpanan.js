/**
 * Penyimpanan di perangkat.
 *  - Token login: expo-secure-store (Keychain iOS / Keystore Android, terenkripsi).
 *    Di versi web SecureStore tidak tersedia, jadi memakai localStorage.
 *  - Cache data API (untuk mode offline): AsyncStorage.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KUNCI_TOKEN = 'sigap_token';
const AWALAN_CACHE = 'sigap_cache:';

const web = Platform.OS === 'web';

export async function simpanToken(token) {
  if (web) return globalThis.localStorage?.setItem(KUNCI_TOKEN, token);
  return SecureStore.setItemAsync(KUNCI_TOKEN, token);
}

export async function ambilToken() {
  try {
    if (web) return globalThis.localStorage?.getItem(KUNCI_TOKEN) ?? null;
    return await SecureStore.getItemAsync(KUNCI_TOKEN);
  } catch (_) {
    return null;
  }
}

export async function hapusToken() {
  try {
    if (web) return globalThis.localStorage?.removeItem(KUNCI_TOKEN);
    return await SecureStore.deleteItemAsync(KUNCI_TOKEN);
  } catch (_) {
    return undefined;
  }
}

/** Simpan respons API terakhir yang berhasil, lengkap dengan waktunya. */
export async function simpanCache(kunci, data) {
  try {
    await AsyncStorage.setItem(AWALAN_CACHE + kunci, JSON.stringify({ data, waktu: new Date().toISOString() }));
  } catch (_) {
    // Cache hanya pelengkap; gagal menyimpan tidak boleh mengganggu aplikasi.
  }
}

/** @returns {Promise<{data:any, waktu:string}|null>} */
export async function ambilCache(kunci) {
  try {
    const isi = await AsyncStorage.getItem(AWALAN_CACHE + kunci);
    return isi ? JSON.parse(isi) : null;
  } catch (_) {
    return null;
  }
}
