/**
 * AuthContext — state login global aplikasi.
 *
 * - Token JWT dari server disimpan di SecureStore (lihat shared/penyimpanan.js) bila "Ingat saya"
 *   dicentang, lalu dipulihkan saat aplikasi dibuka lagi (GET /auth/me memastikan token masih sah).
 * - Setiap request membawa header Authorization: Bearer <token> lewat ApiService.
 * - Respons 401 dari server (token kedaluwarsa/dicabut) langsung mengeluarkan pengguna.
 * - Tidak ada token palsu: tanpa login, pengguna masuk mode tamu (hanya bisa melihat).
 * - Peran (Warga/Mitra/Admin) berasal dari server; pengguna tidak bisa mengganti perannya sendiri.
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiService } from '../../../services/ApiService';
import { sinkronkan } from '../../../services/SinkronService';
import { ambilToken, hapusToken, simpanToken } from '../../../shared/penyimpanan';
import { eventBus } from '../../../shared/EventBus';

// Akun uji Warga & Mitra (password sama dengan DEMO_PASSWORD di server, ditulis di README).
export const AKUN_DEMO = {
  warga: { email: 'indah@sigap.itb.ac.id', label: 'Warga' },
  mitra: { email: 'belva@sigap.itb.ac.id', label: 'Apoteker' },
};
const DEMO_PASSWORD = process.env.EXPO_PUBLIC_DEMO_PASSWORD || 'sigap123';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [authToken, setAuthToken] = useState(null);
  const [memulihkan, setMemulihkan] = useState(true);
  const [semuaKlaim, setSemuaKlaim] = useState([]);

  const bersihkanSesi = useCallback(async () => {
    ApiService.setAuthToken(null);
    setAuthToken(null);
    setCurrentUser(null);
    setSemuaKlaim([]);
    await hapusToken();
  }, []);

  const sesiBerakhir = useCallback(() => {
    bersihkanSesi();
    eventBus.publish('SesiBerakhir', {});
  }, [bersihkanSesi]);

  // Pulihkan sesi tersimpan saat aplikasi dibuka.
  useEffect(() => {
    ApiService.onSesiBerakhir(sesiBerakhir);
    (async () => {
      const token = await ambilToken();
      if (token) {
        ApiService.setAuthToken(token);
        try {
          const user = await ApiService.me();
          setAuthToken(token);
          setCurrentUser(user);
        } catch (err) {
          if (err.status === 401) await bersihkanSesi();
          else {
            // Server tidak terjangkau: tetap masuk dengan token tersimpan, aksi tulis akan dicek server nanti.
            setAuthToken(token);
            setCurrentUser({ id: null, nama: 'Pengguna SIGAP', role: 'Warga', offline: true });
          }
        }
      }
      setMemulihkan(false);
      sinkronkan().catch(() => {});
    })();
  }, [bersihkanSesi, sesiBerakhir]);

  const mulaiSesi = async ({ token, user }, ingat) => {
    ApiService.setAuthToken(token);
    setAuthToken(token);
    setCurrentUser(user);
    if (ingat) await simpanToken(token);
    else await hapusToken();
    sinkronkan().catch(() => {});
    return user;
  };

  const login = async (email, password, ingat = true) => mulaiSesi(await ApiService.login(email, password), ingat);

  const register = async (data) => mulaiSesi(await ApiService.register(data), true);

  /** Masuk cepat dengan akun uji yang memang ada di server (bukan token palsu). */
  const loginDemo = (jenis = 'warga') => login(AKUN_DEMO[jenis].email, DEMO_PASSWORD, false);

  const logout = async () => {
    await bersihkanSesi();
    sinkronkan({ denganPesanan: false }).catch(() => {});
  };

  const muatProfil = async () => {
    const user = await ApiService.me();
    setCurrentUser(user);
    return user;
  };

  // ---------------------------------------------------------- klaim faskes (Mitra & Admin)
  const muatKlaim = async () => {
    const data = await ApiService.daftarKlaim();
    setSemuaKlaim(data);
    return data;
  };

  const ajukanKlaim = async (faskesId) => {
    const res = await ApiService.ajukanKlaim(faskesId);
    setSemuaKlaim((prev) => [res.data, ...prev]);
    eventBus.publish('KlaimDiajukan', { klaimId: res.data.id, faskesId });
    return res.data;
  };

  const putuskanKlaim = async (klaimId, setuju) => {
    const res = await ApiService.putuskanKlaim(klaimId, setuju);
    setSemuaKlaim((prev) => prev.map((k) => (k.id === klaimId ? res.data : k)));
    eventBus.publish(setuju ? 'KlaimDisetujui' : 'KlaimDitolak', { klaimId });
    if (setuju) sinkronkan().catch(() => {});
    return res.data;
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        authToken,
        isAuthenticated: !!authToken,
        memulihkan,
        login,
        register,
        loginDemo,
        logout,
        muatProfil,
        semuaKlaim,
        muatKlaim,
        ajukanKlaim,
        putuskanKlaim,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return context;
}

/**
 * Pastikan pengguna sudah login sebelum aksi tulis. Mengembalikan true bila boleh lanjut;
 * bila belum, menampilkan ajakan masuk.
 */
export function perluLogin({ isAuthenticated }, dialog, navigation, aksi = 'melakukan ini') {
  if (isAuthenticated) return true;
  dialog.show('Masuk dulu, ya', `Kamu perlu masuk untuk ${aksi}.`, [
    { text: 'Nanti', style: 'cancel' },
    { text: 'Masuk', onPress: () => navigation.navigate('Login') },
  ]);
  return false;
}
