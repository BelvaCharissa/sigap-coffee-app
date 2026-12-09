# SIGAP — Sehat, Informasi, Gerak, Akses, Pertolongan

> Obat ada di mana, lewat jalan mana, dan kapan harus ke IGD.

Tugas Besar terintegrasi **II3160 Teknologi Sistem Terintegrasi (TST)** × **II3140 Pengembangan Aplikasi Web & Mobile (PWAM)**, Sistem dan Teknologi Informasi, STEI ITB 2026.

| Nama | NIM | Peran | Tanggung jawab utama |
| :-- | :-- | :-- | :-- |
| Indah Ramadhani | 18224037 | A · Backend & Bisnis | Makalah DDD, microservice + Docker di STB, gateway, kontrak API & API key, layanan integrasi |
| Belva Charissa P H | 18224051 | B · Mobile Developer | Aplikasi Expo (layar, navigasi, form), ApiService, penanganan kondisi gagal, testing, APK |

## Tautan pengumpulan

| Item | Tautan |
| :-- | :-- |
| API publik (STB) | https://coffee.stei.fun/api/health |
| Swagger UI | https://coffee.stei.fun/api/docs/ |
| Layanan integrasi (di luar STB, Vercel) | `<isi URL Vercel>/api/health` |
| APK release (`Aplikasi_Release.apk`) | `<isi tautan unduhan EAS / Drive>` |
| Video demo YouTube | `<isi tautan YouTube>` |
| Entri API Registry kelas | `<isi tautan registry>` |
| Kesepakatan integrasi tertulis | [docs/KESEPAKATAN_INTEGRASI.md](docs/KESEPAKATAN_INTEGRASI.md) |
| Laporan testing (PDF) | `<isi tautan laporan testing>` · tabel uji pendukung: [docs/LAPORAN_TESTING.md](docs/LAPORAN_TESTING.md) |
| README.pdf | [docs/README.pdf](docs/README.pdf) |
| Kontrak API | [backend/openapi.yaml](backend/openapi.yaml) · [Postman](sigap-postman-collection.json) |

## Akun demo

| Peran | Email | Sandi |
| :-- | :-- | :-- |
| Warga | `indah@sigap.itb.ac.id` | `sigap123` |
| Mitra (apoteker pengelola Apotek Kimia Farma Dago) | `belva@sigap.itb.ac.id` | `sigap123` |
| Admin | `admin@sigap.stei.fun` | diberikan langsung ke dosen/asisten (tidak ditulis di repositori) |

Di layar Masuk ada tombol **Warga** dan **Apoteker** untuk login demo sekali ketuk. Sandi demo bisa diganti lewat `DEMO_PASSWORD` di `.env` STB. API key untuk kelompok lain dan dosen dibagikan lewat kanal privat, satu key per kelompok.

---

## 1. Masalah, pengguna, dan kebutuhan

Warga Bandung yang sakit ringan sering bolak-balik apotek karena obat habis, terjebak genangan saat musim hujan, dan bingung kapan cukup istirahat di rumah atau harus ke IGD. SIGAP menggabungkan tiga hal:

1. **Ketersediaan obat** di faskes terdekat dari laporan warga dan apoteker terverifikasi (core).
2. **Rute aman** ke faskes: opsi tercepat vs teraman berdasarkan laporan banjir/longsor dan cuaca (core).
3. **Kartu Siaga**: panduan triase dari rujukan Kemenkes RI dan WHO (supporting).

**Pengguna sasaran:** warga (pencari obat), apoteker/mitra faskes (pemberi kabar stok dan pemroses pesanan), admin (verifikasi klaim apotek, kelola API key kelompok lain), dan kelompok lain (konsumen API publik).

### User story utama

| ID | Sebagai… | Saya ingin… | Kriteria penerimaan | Layar |
| :-- | :-- | :-- | :-- | :-- |
| US-1 | warga | mencari apotek yang punya obat tertentu | Daftar terurut jarak, status Ada/Habis/Belum pasti beserta kesegarannya | Cari obat, Detail faskes |
| US-2 | warga | melaporkan stok obat | Wajib login; maks 1 laporan per obat per faskes per jam (429 dengan pesan jelas) | Detail faskes |
| US-3 | apoteker | memperbarui stok apotek saya | Hanya pengelola hasil klaim yang disetujui Admin yang dihitung terverifikasi | Detail faskes |
| US-4 | warga | memesan obat untuk diambil | Obat keras ditolak (butuh resep); status: Menunggu → Disiapkan → Siap diambil → Selesai | Detail faskes |
| US-5 | warga | tahu rute teraman ke faskes | Dua opsi dengan skor 0–100; peringatan bila semua berisiko | Rute aman |
| US-6 | warga | melapor / membenarkan genangan | Laporan warga aktif setelah 2 konfirmasi; kedaluwarsa 3 jam | Rute aman |
| US-7 | warga | tahu kapan harus ke IGD | Kartu berurgensi Rumah/Puskesmas/IGD, disclaimer, sumber resmi | Panduan |
| US-8 | warga | siaga saat datang ke acara budaya ramai | Acara KKB + faskes terdekat + stok + bahaya → skor kesiapan dan tombol rute | Jelajah |
| US-9 | warga | jalan sehat yang aman | Rute NusaJalur + cuaca + bahaya → saran berangkat/tunda dan barang bawaan | Jelajah |
| US-10 | admin | memberi dan mencabut akses kelompok lain | Key per kelompok, bisa dicabut (403 setelahnya) | API `/admin/api-keys` |

### Kebutuhan non-fungsional

| Kebutuhan | Penerapan |
| :-- | :-- |
| Keamanan | Sandi di-hash scrypt; JWT dengan rahasia dari `.env` (server menolak start di produksi tanpa `JWT_SECRET`); API key disimpan sebagai hash SHA-256; otorisasi per peran; tidak ada rahasia di repositori |
| Ketersediaan | Docker `restart: unless-stopped` + healthcheck; data di volume `sigap-data` (tidak hilang saat restart); aplikasi tetap jalan memakai cache HP saat STB mati |
| Batas sumber daya STB | `mem_limit`/`cpus` di semua kontainer (core 256 MB/0,5 CPU, gateway 64 MB/0,25 CPU); penyimpanan file JSON (tanpa DB server); layanan integrasi dipindah ke Vercel |
| Ketahanan beban | Nginx `limit_req` 15 r/s + burst 20 → 429; kuota per API key per menit → 429 + `Retry-After` |
| Ketahanan integrasi | Timeout 5–6 detik, retry 1× untuk GET/5xx/429, cache respons sukses terakhir berlabel waktu, tidak pernah mengarang data |
| Kegunaan | Bahasa Indonesia sehari-hari, area sentuh ≥ 44 px, banner sumber data (Online/Cache/Offline) dengan tombol Coba lagi |

---

## 2. Arsitektur

```mermaid
flowchart LR
  subgraph HP[Aplikasi SIGAP · Expo]
    UI[Layar & Context] --> AS[ApiService<br/>timeout · retry · cache]
  end
  subgraph STB[STB · Docker]
    NG[Nginx gateway<br/>rate limit 15 r/s] --> CORE[core-service Express<br/>JWT · API key · domain DDD]
    CORE --> VOL[(volume sigap-data<br/>db.json)]
  end
  subgraph VERCEL[Vercel · di luar STB]
    INT[sigap-integration-service<br/>/siaga-acara · /jelajah-sehat]
  end
  CF[Cloudflare Tunnel<br/>coffee.stei.fun] --> NG
  AS -->|HTTPS + Bearer JWT| CF
  AS -->|HTTPS| INT
  INT -->|X-API-Key| CF
  INT -->|HTTPS| KKB[KKB · ciciclaypot<br/>/api/events]
  INT -->|X-API-Key| NJ[NusaJalur · matchabaobei<br/>/public/measured-trails]
  CORE -->|proksi + cache| KKB
  CORE -->|proksi + cache| NJ
  CORE --> OM[Open-Meteo]
  KG[Kelompok lain] -->|X-API-Key| CF
```

### Bounded context (DDD)

| Context | Jenis | Aggregate / domain service | Invariant penting |
| :-- | :-- | :-- | :-- |
| Ketersediaan Obat | Core | `StokFaskes`, `PenghitungStatusStok`, `Pesanan` | Mitra pengelola mengalahkan warga; kesegaran < 24 j segar, 24–72 j memudar, > 72 j kedaluwarsa; 1 laporan/obat/faskes/jam; konflik ditandai |
| Rute Aman | Core | `PenilaiKeamananRute` | Selalu dua opsi; skor 0–100 dikurangi bahaya & cuaca ekstrem; peringatan bila semua < 50 |
| Direktori Faskes | Supporting | `Faskes` | Koordinat valid; tolak duplikat < 30 m |
| Kondisi Jalan | Supporting | `BahayaJalan`, ACL Open-Meteo | Aktif bila ≥ 2 konfirmasi warga atau 1 dari Mitra/Admin; kedaluwarsa 3 jam |
| Panduan Siaga | Supporting | `KartuSiaga`, `PemilihKartu` | Wajib urgensi, sumber resmi, disclaimer |
| Akun & Mitra | Generic (Open Host Service) | `Akun`, `KlaimFaskes`, `ApiKey` | Satu faskes satu pengelola; peran hanya diubah Admin; key bisa dicabut |

Relasi ke kelompok lain: KKB dan NusaJalur dikonsumsi lewat **Anti-Corruption Layer** (`normalisasiAcara`, `normalisasiJalur`) sehingga model mereka tidak bocor ke domain SIGAP. SIGAP sendiri menyediakan **Open Host Service** `/public/*` dengan bahasa publik yang stabil.

### Pemilihan teknologi (terhadap kendala STB)

| Pilihan | Alasan | Alternatif yang ditolak |
| :-- | :-- | :-- |
| Node.js + Express, image `node:20-alpine`, user non-root | Ringan (< 80 MB RAM), satu bahasa dengan aplikasi | Spring/Django: RAM jauh lebih besar |
| Penyimpanan file JSON di volume, tulis atomik (tmp + rename, debounce 300 ms) | Data kecil (puluhan faskes, ratusan laporan), tanpa proses DB tambahan | PostgreSQL/Mongo: + 150–300 MB RAM di STB |
| Nginx gateway | Rate limit, satu pintu masuk, menyajikan Swagger & web build | Expose Express langsung: tanpa pembatas beban |
| JWT untuk pengguna | Stateless, peran ikut di token tapi user dimuat ulang tiap request (peran yang diubah Admin langsung berlaku) | Sesi server: perlu store tambahan |
| API key per kelompok | Mudah dipakai server-to-server, bisa dicabut per kelompok, kuota per kelompok | OAuth client credentials: berlebihan untuk skala kelas |
| Layanan integrasi di Vercel | Panggilan keluar paralel tidak membebani STB; tetap hidup saat STB mati | Menjalankannya di STB (melanggar ketentuan & membebani) |

### Skenario gangguan dan strateginya

| Skenario | Yang terjadi | Strategi |
| :-- | :-- | :-- |
| API kelompok lain mati / timeout | Core & layanan integrasi menunggu maks 5 detik | Retry 1×, lalu respons sukses terakhir dari cache (label `cachedAt`, maks 24 jam), atau daftar kosong dengan `status: Offline`. Aplikasi menampilkan banner jujur, tidak ada data karangan |
| Key kita ditolak kelompok lain (401/403) | Tidak di-retry | Pesan "Kunci ditolak", hubungi kelompok terkait; fitur lain tetap jalan |
| 429 dari kelompok lain | | Retry menghormati `Retry-After` (maks 2 detik), lalu cache |
| Lonjakan permintaan ke SIGAP | | Nginx 15 r/s + burst 20 → 429; kuota per API key (default 120/menit) → 429 + `Retry-After` |
| Key kelompok lain bocor / disalahgunakan | | Admin `POST /admin/api-keys/:id/revoke` → langsung 403; buat key baru |
| STB mati (Cloudflare 1033/530) | | Aplikasi memakai cache AsyncStorage terakhir (banner "Cache · waktu"); rute dihitung di HP dengan domain service yang sama; layanan integrasi tetap menyajikan data kelompok lain |
| Kontainer restart | | Volume `sigap-data`; flush ke disk saat SIGTERM |
| Token kedaluwarsa | 401 `TOKEN_KEDALUWARSA` | Aplikasi menghapus token, kembali ke layar Masuk dengan dialog "Sesi berakhir" |

---

## 3. Autentikasi dan otorisasi

| Mekanisme | Untuk | Cara pakai |
| :-- | :-- | :-- |
| JWT (Bearer) | Pengguna aplikasi | `POST /api/auth/login` → `Authorization: Bearer <token>` (berlaku `JWT_EXPIRES_IN`, default 7 hari) |
| API key | Kelompok lain | Header `X-API-Key: <key>` ke `/api/public/*`. 401 tanpa key/salah, 403 dicabut, 429 kuota habis |

| Endpoint | Publik | Warga | Mitra | Admin |
| :-- | :-: | :-: | :-: | :-: |
| GET faskes, obat, stok, cuaca, bahaya, kartu, rute | ✓ | ✓ | ✓ | ✓ |
| Lapor stok, lapor/konfirmasi bahaya, pesan obat | | ✓ | ✓ | ✓ |
| Tambah faskes, ajukan klaim | | | ✓ | ✓ (tambah) |
| Proses pesanan faskes sendiri | | | ✓ pengelola | ✓ |
| Putuskan klaim, ubah peran, kelola API key | | | | ✓ |

Endpoint lama `/auth/switch-role` (pengguna bisa menjadikan dirinya Admin) **sudah dihapus**; peran hanya diubah Admin lewat `PATCH /admin/users/:id/role`.

## 4. Endpoint

Base URL `https://coffee.stei.fun/api` (juga tersedia di `/api/v1`). Detail lengkap di [Swagger](https://coffee.stei.fun/api/docs/) / [openapi.yaml](backend/openapi.yaml).

| Method | Path | Auth | Keterangan |
| :-- | :-- | :-- | :-- |
| GET | `/health` | – | Status & jumlah data |
| POST | `/auth/login`, `/auth/register` | – | Login / daftar Warga atau Mitra |
| GET | `/auth/me` | JWT | Profil |
| GET/POST | `/klaim` | JWT (POST: Mitra) | Klaim pengelolaan faskes |
| POST | `/klaim/:id/approve`, `/klaim/:id/reject` | Admin | Putuskan klaim |
| GET | `/admin/users` · PATCH `/admin/users/:id/role` | Admin | Kelola peran |
| GET/POST | `/admin/api-keys` · POST `/:id/revoke`, `/:id/activate` | Admin | Kelola key kelompok lain |
| GET | `/faskes`, `/faskes/:id` | – | `?kategori=&q=` |
| POST | `/faskes` | Mitra/Admin | Tolak duplikat < 30 m (409) |
| GET | `/obat`, `/stok?faskesId=&obatId=` | – | Status stok terhitung |
| POST | `/stok/lapor` | JWT | 429 bila melewati batas |
| GET/POST | `/pesanan` · PATCH `/pesanan/:id/status` | JWT | Pesan & proses obat |
| GET | `/kondisi-jalan/cuaca` | – | Open-Meteo → cache → Offline |
| GET/POST | `/kondisi-jalan/bahaya` · POST `/:id/konfirmasi` | POST: JWT | Laporan bahaya |
| POST | `/rute-aman/hitung` | – | Tercepat vs teraman |
| GET | `/kartu-siaga?q=` | – | Panduan triase |
| GET | `/public/faskes`, `/public/stok-summary`, `/public/hazard-alerts` | X-API-Key | Untuk kelompok lain |
| GET | `/peer/kkb`, `/peer/matchabaobei`, `/peer/matchabaobei/nearby` | – | Proksi ke kelompok lain + cache |

Contoh:

```bash
# login
curl -s -X POST https://coffee.stei.fun/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"indah@sigap.itb.ac.id","password":"sigap123"}'

# lapor stok (pakai token dari login)
curl -s -X POST https://coffee.stei.fun/api/stok/lapor -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"faskesId":"faskes_1","obatId":"obat_1","status":"Ada"}'

# kelompok lain
curl -s https://coffee.stei.fun/api/public/stok-summary -H "X-API-Key: $KEY_KELOMPOK"
```

## 5. Integrasi dengan kelompok lain

| Kelompok | API | Yang dipakai | Dipakai di fitur |
| :-- | :-- | :-- | :-- |
| **ciciclaypot — KKB** (Kalender Kegiatan Budaya) | `https://ciciclaypot.stei.fun/api/events?from&to&min_attendance` (publik) | Nama, tanggal, lokasi (lat/lon), indoor/outdoor, perkiraan pengunjung | **Siaga acara budaya**: tiap acara dihitung skor kesiapannya dari faskes terdekat, stok paracetamol & oralit, bahaya jalan dalam 1,5 km, dan cuaca; tombol langsung ke rute aman |
| **matchabaobei — NusaJalur** | `/api/v1/public/measured-trails?min_kcal&max_kcal`, `/public/destinations-nearby` (X-API-Key) | Rute jalan budaya terukur: langkah, kkal, durasi, titik singgah & UMKM | **Jalan sehat**: saran Aman/Hati-hati/Tunda dari cuaca & bahaya SIGAP, barang bawaan (air, oralit, payung), faskes terdekat dari titik awal |

Alurnya: aplikasi → **layanan integrasi** (Vercel, `integration-service/`) yang menggabungkan data kelompok lain dengan `/public/*` SIGAP memakai X-API-Key. Bila layanan integrasi tidak terjangkau, aplikasi memakai proksi `/peer/*` di core lalu (untuk KKB) API publik KKB langsung, dan memperkaya datanya di HP dengan fungsi skor yang sama (`integration-service/lib/skor.js`). Kesepakatan tertulis: [docs/KESEPAKATAN_INTEGRASI.md](docs/KESEPAKATAN_INTEGRASI.md). Bukti pemanggilan: `GET <layanan-integrasi>/api/log` (50 panggilan terakhir) dan layar Profil → "Cek integrasi".

---

## 6. Menjalankan

### Backend di STB

```bash
git clone https://github.com/BelvaCharissa/sigap-coffee-app.git && cd sigap-coffee-app
cp .env.example .env          # isi JWT_SECRET, MATCHA_API_KEY, TUNNEL_TOKEN
./stb-up.sh                   # membuat ADMIN_PASSWORD & PARTNER_API_KEYS bila kosong, lalu docker compose up -d --build
curl http://localhost/api/health
```

Variabel penting (`.env`, tidak di-commit): `JWT_SECRET`, `ADMIN_PASSWORD`, `DEMO_PASSWORD`, `PARTNER_API_KEYS=kelompok:key,...`, `API_KEY_QUOTA_PER_MIN`, `MATCHA_API_URL`, `MATCHA_API_KEY`, `KKB_API_URL`, `TUNNEL_TOKEN`. Cloudflare Tunnel diarahkan ke `http://localhost:80` (gateway).

### Backend lokal

```bash
cd backend && npm install && npm run dev      # http://localhost:3000/api, Swagger di /api/docs
npm run reset-data                            # kembali ke data awal
```

### Layanan integrasi

```bash
cd integration-service
cp .env.example .env    # SIGAP_API_URL, SIGAP_API_KEY, MATCHA_API_URL, MATCHA_API_KEY, KKB_API_URL
node server.js          # http://localhost:4000/api/health
npx vercel --prod       # deploy (set env yang sama di dashboard Vercel)
```

### Aplikasi

```bash
npm install
npx expo start          # Expo Go / emulator
```

Atur `EXPO_PUBLIC_API_URL` (default `https://coffee.stei.fun/api`) dan `EXPO_PUBLIC_INTEGRATION_URL` (URL Vercel + `/api`) di `.env` atau `eas.json`. Aplikasi tidak menyimpan API key kelompok lain; key hanya ada di server.

### APK release

```bash
npx eas build -p android --profile production   # buildType apk, URL https
```

Unduh hasilnya dan beri nama `Aplikasi_Release.apk`. Ikon dan splash ada di `assets/` (`app.json`).

---

## 7. Aplikasi

Navigasi: **Stack** (Landing → Masuk/Daftar → MainTabs → Detail faskes, Detail kartu, Jelajah) + **Bottom Tab** (Beranda, Panduan, Cari obat, Rute, Profil).

| Layar | Isi |
| :-- | :-- |
| Landing, Masuk, Daftar | Validasi form dengan pesan jelas; "Ingat saya" menyimpan token di SecureStore (web: localStorage); login demo sekali ketuk |
| Beranda | Cuaca, pratinjau acara KKB dengan skor kesiapan, rute jalan sehat NusaJalur, faskes terdekat, banner sumber data |
| Cari obat | Filter obat & jenis faskes, tarik untuk muat ulang, tambah faskes (Mitra/Admin) |
| Detail faskes | Status stok per obat (kesegaran, dari apoteker, ada laporan berbeda), lapor stok, pesan obat, proses pesanan (pengelola), klaim apotek |
| Rute aman | Skor dari server (fallback hitung di HP), lapor & benarkan bahaya, berangkat dari lokasi acara KKB |
| Jelajah | Tab Siaga acara budaya (KKB) dan Jalan sehat (NusaJalur) dengan detail yang bisa dibuka |
| Panduan | Kartu siaga dengan urgensi dan sumber |
| Profil | Riwayat laporan & pesanan, klaim (Admin memutuskan), cek server & integrasi, keluar |

State: `AuthContext` (sesi, klaim), domain service per bounded context, `SinkronService` (mengisi domain service dari API dan mengabarkan status Online/Cache/Sebagian/Bawaan). Semua panggilan jaringan lewat `src/services/ApiService.js`: timeout 6 detik (AbortController), retry 1× untuk GET pada galat jaringan/5xx/429, cache AsyncStorage, pesan galat berbahasa Indonesia, 401 → sesi berakhir.

## 8. Testing

| Bagian | Perintah | Hasil |
| :-- | :-- | :-- |
| Aplikasi (Jest + jest-expo + Testing Library) | `npm test` | 32/32 lulus |
| Backend (node:test, unit invariant + integrasi HTTP) | `npm run test:backend` | 21/21 lulus |
| Layanan integrasi (node:test) | `npm run test:integrasi` | 34/34 lulus |

Laporan testing lengkap ada di PDF laporan kelompok; tabel uji fungsional, uji integrasi API, kasus gagal, dan bug yang ditemukan juga dirangkum di [docs/LAPORAN_TESTING.md](docs/LAPORAN_TESTING.md). Koleksi Postman berisi uji status (login sandi kosong 400, warga ke admin 403, tanpa key 401).

## 9. Struktur repositori

```
backend/                 core-service (Express) + Dockerfile + nginx.conf + openapi.yaml + test/
  src/app.js             susunan app (dipakai server & test)
  src/routes/            domain, akun (auth/klaim/admin), pesanan, mitra-kelompok (public & peer)
  src/middleware/auth.js JWT, peran, API key per kelompok
  src/data/store.js      penyimpanan JSON di volume
  src/domain/            domain service DDD (stok, rute, kartu)
integration-service/     layanan integrasi (Vercel) + test/
src/                     aplikasi Expo
  contexts/<context>/    domain + application + infrastructure per bounded context
  services/              ApiService, SinkronService
  screens/ components/ navigation/ shared/
__tests__/               unit test Jest aplikasi
docs/                    openapi, kesepakatan integrasi, laporan testing, README.pdf
docker-compose.yml       core + gateway (+ tunnel opsional), volume sigap-data
```

## 10. Catatan keamanan

Versi awal repositori pernah memuat `JWT_SECRET` dan `API_KEY` contoh di README. Nilai itu tidak lagi dipakai kode (tidak ada nilai default rahasia), dan **semua rahasia di STB sudah/harus dirotasi**. Key kelompok lain dibuat ulang per kelompok lewat `stb-up.sh` atau `/admin/api-keys`.
