# Laporan Testing — SIGAP

Tanggal uji: 9 Desember 2026 · Versi: 2.0.0 · Penguji: Belva Charissa P H (aplikasi), Indah Ramadhani (backend)

## 1. Ringkasan

| Lapisan | Alat | Jumlah uji | Lulus | Perintah |
| :-- | :-- | :-: | :-: | :-- |
| Aplikasi: logika, ApiService, komponen | Jest 30 + jest-expo + @testing-library/react-native | 32 | 32 | `npm test` |
| Backend: invariant domain + HTTP | node:test | 21 | 21 | `npm run test:backend` |
| Layanan integrasi | node:test | 34 | 34 | `npm run test:integrasi` |
| Uji fungsional & integrasi end-to-end | Manual (web build + API lokal & publik) | 24 | lihat §4–5 | — |

## 2. Unit test aplikasi (Jest)

| File | Yang diuji |
| :-- | :-- |
| `__tests__/validasi.test.js` | Validasi login, daftar (sandi sama, nama wajib), faskes (koordinat, koma desimal), laporan bahaya (0–300 cm) |
| `__tests__/PenghitungStatusStok.test.js` | Tanpa laporan → Tidak Yakin; mitra pengelola mengalahkan warga lebih baru; mitra faskes lain tidak terverifikasi; laporan > 72 jam kedaluwarsa; konflik 24 jam ditandai |
| `__tests__/ApiService.test.js` | Header Bearer; retry GET saat 503; POST tidak di-retry dan pesan 429 diteruskan; jaringan putus → `OFFLINE`; timeout AbortController → `TIMEOUT`; 401 memicu sesi berakhir; cache dipakai saat gagal dengan label waktu; tanpa cache → Offline & data `null`; fallback KKB: layanan integrasi & proksi mati → API KKB langsung; layanan integrasi menjawab 200 tapi NusaJalur di belakangnya mati → tidak dianggap Online; semua sumber mati → daftar kosong |
| `__tests__/integrasi.test.js` | Normalisasi acara KKB mentah vs hasil layanan integrasi; normalisasi jalur NusaJalur; faskes terdekat + status stok; genangan + hujan lebat menurunkan kesiapan; jalur tanpa data tidak dinyatakan aman |
| `__tests__/SinkronService.test.js` | Pemetaan faskes (lat/lng, pemilik, jarak), bahaya (status aktif), obat; hook `useSinkron` ikut berubah saat status sinkron berubah |
| `__tests__/StatusData.test.js` | Banner tersembunyi saat Online; label cache + tombol Coba lagi berfungsi |

## 3. Backend dan layanan integrasi

Backend (`backend/test/`): login sandi kosong 400 / salah 401; JWT tanpa `passwordHash`; register (validasi, tidak bisa jadi Admin, email ganda 409); `switch-role` dihapus (404) dan ubah peran hanya Admin; lapor stok wajib login + rate limit 429; mitra hanya terverifikasi di faskesnya; tambah faskes (warga 403, duplikat 409); bahaya warga aktif setelah 2 konfirmasi; API key (tanpa 401, salah 401, benar 200, dicabut 403); admin membuat key baru; rute aman 404/200; JSON rusak 400; pesanan (obat keras 422, hanya pengelola memproses); 7 invariant DDD.

Layanan integrasi (`integration-service/test/`): haversine & faskes terdekat; status Online + log; retry 5xx / jaringan / 429 (Retry-After ≤ 2 s); tanpa retry 4xx & 401/403; timeout → cache berlabel `cachedAt` atau Offline; cache basi tidak dipakai; key belum diatur → "Belum diatur"; URL log menyamarkan key; 12 uji skor kesiapan acara & rekomendasi jalur.

## 4. Uji fungsional aplikasi

Lingkungan: build web (`expo export`) dengan backend & layanan integrasi lokal, Edge headless 430×900; data acara dari API KKB publik (live).

| ID | Skenario | Langkah | Hasil yang diharapkan | Hasil |
| :-- | :-- | :-- | :-- | :-- |
| F-01 | Landing | Buka aplikasi tanpa sesi | Landing dengan Masuk / Buat akun / Lihat tanpa akun | Lulus |
| F-02 | Login demo Mitra | Masuk dengan akun Mitra | Beranda "Halo, Belva", token tersimpan | Lulus |
| F-03 | Sesi dipulihkan | Muat ulang aplikasi | Langsung ke Beranda tanpa login ulang | Lulus (token di storage → `/auth/me`) |
| F-04 | Validasi login | Email tanpa @, sandi 3 huruf | Pesan galat di bawah form, tidak memanggil API | Lulus (unit test) |
| F-05 | Login salah | Sandi salah | "Email atau kata sandi salah" | Lulus (401 → pesan server) |
| F-06 | Daftar akun | Isi nama, email, sandi berbeda | "Kata sandi belum sama" | Lulus (unit test) |
| F-07 | Beranda | Setelah login | Cuaca, 3 titik genangan, acara KKB dengan tag Kesiapan, faskes terdekat | Lulus |
| F-08 | Jelajah – Siaga acara | Ketuk "Lihat semua" acara | Daftar acara KKB, skor, alasan, faskes + stok, tombol Rute | Lulus |
| F-09 | Jelajah – Jalan sehat | Tab Jalan sehat | Rute NusaJalur atau pesan "layanan tidak terjangkau" bila mati | Lulus (NusaJalur 530 → pesan kosong yang jujur) |
| F-10 | Lapor stok tamu | Tamu ketuk "Lapor stok" | Dialog minta masuk | Lulus |
| F-11 | Lapor stok 2× | Warga lapor obat yang sama 2× dalam 1 jam | Galat "sudah melaporkan … 1 jam terakhir" | Lulus (429) |
| F-12 | Pesan obat keras | Pesan Amoxicillin | Tombol Pesan nonaktif, label "perlu resep" | Lulus |
| F-13 | Proses pesanan | Mitra pengelola: Siapkan → Siap diambil → Sudah diambil | Status berubah berurutan | Lulus (API) |
| F-14 | Rute aman | Pilih faskes | Dua opsi + skor dari server | Lulus |
| F-15 | Rute dari acara | Detail acara → Rute | Titik berangkat = lokasi acara | Lulus |
| F-16 | Lapor bahaya | Isi lokasi kosong | "Lokasi wajib diisi" | Lulus (unit test) |
| F-17 | Klaim apotek | Mitra ajukan klaim → Admin setujui di Profil | Faskes jadi milik Mitra, laporannya terverifikasi | Lulus (API) |
| F-18 | Keluar | Profil → Keluar | Token dihapus, kembali ke Landing | Lulus |

## 5. Uji integrasi API dan kasus gagal

| ID | Skenario | Hasil yang diharapkan | Hasil |
| :-- | :-- | :-- | :-- |
| I-01 | Layanan integrasi → KKB (live) + SIGAP (X-API-Key) | `sumber.kkb = Online`, `sumber.sigap = Online`, 14 acara dengan skor | Lulus |
| I-02 | Proksi core `/peer/kkb` | `status: Online`, data acara ternormalisasi | Lulus |
| I-03 | NusaJalur mati (HTTP 530) | `status: Offline`/`Cache`, daftar kosong, tidak ada data karangan | Lulus |
| I-04 | Layanan integrasi mati | Aplikasi jatuh ke proksi core lalu API KKB langsung, diperkaya di HP | Lulus (unit test) |
| I-05 | STB mati | Banner "Cache · waktu", data terakhir tetap tampil, rute dihitung di HP | Lulus (unit test + mode offline) |
| I-06 | Tanpa X-API-Key ke `/public/*` | 401 | Lulus |
| I-07 | Key dicabut | 403 | Lulus |
| I-08 | Kuota key habis | 429 + `Retry-After` | Lulus |
| I-09 | Token kedaluwarsa | 401 → aplikasi kembali ke Masuk dengan dialog | Lulus (unit test) |
| I-10 | Timeout 6 detik | Pesan "Server terlalu lama menjawab" | Lulus (unit test) |
| I-11 | Restart kontainer | Akun baru tetap bisa login setelah restart | Lulus (uji restart dengan DATA_DIR) |

## 6. Bug yang ditemukan dan diperbaiki

| No | Bug | Dampak | Perbaikan |
| :-: | :-- | :-- | :-- |
| 1 | Login menerima sandi kosong; sandi disimpan teks biasa | Siapa saja bisa masuk ke akun mana pun | Validasi 400, hash scrypt + `timingSafeEqual` |
| 2 | `/auth/switch-role` bisa menjadikan diri Admin | Eskalasi hak akses | Endpoint dihapus; `PATCH /admin/users/:id/role` khusus Admin |
| 3 | Aplikasi memakai token tiruan, sesi tidak disimpan | Login tidak nyata, hilang saat ditutup | Token JWT asli di SecureStore/localStorage, pemulihan sesi via `/auth/me` |
| 4 | README menyebut kelompok yang tidak dipakai dan memuat rahasia | Dokumentasi tidak sesuai, rahasia bocor | README ditulis ulang, rahasia dihapus dan dirotasi |
| 5 | Data hanya di memori | Semua laporan hilang saat restart | Penyimpanan JSON atomik di volume `sigap-data` |
| 6 | Fallback KKB menampilkan acara karangan | Pengguna tertipu data palsu | Cache berlabel waktu atau daftar kosong |
| 7 | Data NusaJalur hanya muncul di Alert | Integrasi tidak dipakai nyata | Layar Jelajah + rekomendasi berbasis data SIGAP |
| 8 | Tidak ada unit test Jest | — | 30 uji Jest |
| 9 | Layanan integrasi berjalan di STB | Melanggar ketentuan, membebani STB | Dipindah ke `integration-service/` (Vercel) |
| 10 | Mitra mana pun dianggap terverifikasi di semua faskes | Laporan stok bisa dimanipulasi | Terverifikasi hanya bila `faskes.pemilikId` = pelapor |
| 11 | Jumlah stok ("Sisa 12 botol") di-hardcode | Informasi palsu | Diganti status + kesegaran laporan nyata |
| 12 | `npm test` backend gagal di Node 24 (`node --test test/`) | CI/uji lokal gagal | `node --test test/*.test.js` |
| 13 | Uji komponen gagal: `phosphor-react-native` berformat ESM | Test suite tidak jalan | `transformIgnorePatterns` di konfigurasi Jest |
| 14 | Tab Jalan sehat menulis "Data terbaru dari server" padahal NusaJalur mati (layanan integrasi tetap menjawab 200) | Status menyesatkan | Status hulu (`sumber.nusajalur`/`sumber.kkb`) diperiksa; Offline → lanjut ke sumber berikutnya / tampil Offline |
| 15 | Banner status (Online/Cache/Offline) tidak muncul di Beranda saat STB mati | Pengguna tidak tahu datanya lama | `useSinkron` membaca `payload` dari event EventBus; ditambah uji hook |

## 7. Catatan

- Uji di APK release dilakukan ulang setelah build EAS (`Aplikasi_Release.apk`) dengan skenario F-01 – F-18 dan I-05 (mode pesawat).
- Saat pengujian, STB (`coffee.stei.fun`, Cloudflare 1033) dan server NusaJalur (HTTP 530) sedang dimatikan, bukan rusak; ketika menyala keduanya berjalan normal. Uji end-to-end karena itu memakai backend lokal, dan perilaku Offline/Cache aplikasi justru teruji pada kondisi ini (F-09, I-03, I-05).
