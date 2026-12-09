# SIGAP — Layanan Integrasi (`sigap-integration-service`)

Layanan kecil berbasis Node.js (tanpa dependensi npm) yang **menggabungkan API SIGAP dengan API dua kelompok lain** menjadi fitur gabungan untuk aplikasi SIGAP (Bandung):

| Fitur gabungan | Endpoint | API yang dipakai |
|---|---|---|
| **Siaga Acara Budaya** — kesiapan kesehatan di sekitar acara budaya | `GET /api/siaga-acara` | KKB *ciciclaypot* (`/events`) + SIGAP (`/public/faskes`, `/public/stok-summary`, `/public/hazard-alerts`, `/kondisi-jalan/cuaca`) |
| **Jalan Sehat Siaga** — rekomendasi jalur jalan sehat | `GET /api/jelajah-sehat` | NusaJalur *matchabaobei* (`/public/measured-trails`, `/public/destinations-nearby`) + SIGAP (faskes, hazard, cuaca) |

## Tujuan

1. Memakai API kelompok lain **secara nyata** di dalam fitur (bukan sekadar ditampilkan): acara KKB dinilai kesiapannya memakai faskes, stok obat, laporan bahaya dan cuaca SIGAP; jalur NusaJalur diberi rekomendasi aman/tunda berdasarkan data SIGAP.
2. Tetap jujur ketika sumber bermasalah: **tidak pernah mengarang data**. Jika upstream gagal, layanan memakai respons sukses terakhir dari cache (diberi label `cachedAt`) atau mengembalikan hasil kosong/`null` dengan pesan berbahasa Indonesia yang jelas.
3. Menyimpan **bukti pemanggilan** (log setiap panggilan upstream).

## Kenapa tidak dijalankan di STB?

- **Batas sumber daya STB**: Set-Top Box yang menjalankan microservice inti SIGAP punya RAM & CPU sangat terbatas. Layanan integrasi melakukan banyak panggilan keluar paralel, retry, dan cache — beban tambahan ini berisiko mengganggu layanan inti.
- **Aturan tugas (TST-5)**: layanan integrasi wajib di-deploy **di luar STB**. Layanan ini di-deploy sebagai fungsi serverless di **Vercel**, dan tetap bisa dijalankan lokal dengan `node server.js`.
- **Ketahanan**: bila STB mati (mis. Cloudflare error 1033 / HTTP 530), layanan integrasi tetap hidup, tetap menyajikan data kelompok lain, dan menandai bagian SIGAP sebagai `Offline`/`Cache`.

## Struktur

```
integration-service/
  package.json          # tanpa dependensi; start & test
  server.js             # router node:http untuk lokal (PORT default 4000), memakai handler yang sama
  vercel.json           # konfigurasi Vercel (runtime Node, CORS, maxDuration)
  .env.example
  api/                  # fungsi Vercel: module.exports = (req, res) => ...
    health.js  siaga-acara.js  jelajah-sehat.js  log.js
  lib/
    http.js             # fetchJson (timeout, retry, cache, log)
    geo.js              # haversine & pencarian terdekat
    sigap.js kkb.js nusajalur.js   # klien upstream
    skor.js             # fungsi penilaian murni (diuji unit)
    respond.js          # helper JSON + CORS
  test/                 # node:test — skor, geo, http (fetch di-mock)
```

## Variabel lingkungan

| Nama | Default | Keterangan |
|---|---|---|
| `SIGAP_API_URL` | `https://coffee.stei.fun/api/v1` | Base URL SIGAP core (STB) |
| `SIGAP_API_KEY` | *(kosong)* | Header `X-API-Key` untuk `/public/*`. Kosong → status `Belum diatur` (cuaca tetap dipanggil, tidak butuh key) |
| `KKB_API_URL` | `https://ciciclaypot.stei.fun/api` | API acara budaya KKB (publik, tanpa key, ~10 req/s) |
| `MATCHA_API_URL` | `https://matchabaobei.stei.fun/api/v1` | API NusaJalur |
| `MATCHA_API_KEY` | *(kosong)* | Header `X-API-Key` NusaJalur. Kosong → jalur kosong + status `Belum diatur` |
| `PORT` | `4000` | Hanya untuk server lokal |

## Menjalankan lokal

Butuh Node.js ≥ 18 (fetch bawaan). Tidak perlu `npm install`.

```bash
cd integration-service
cp .env.example .env      # isi SIGAP_API_KEY & MATCHA_API_KEY bila ada
node server.js            # atau: npm start
# Layanan integrasi SIGAP berjalan di http://localhost:4000

npm test                  # = node --test  (menjalankan test/*.test.js)
```

`server.js` membaca `.env` otomatis bila ada (memakai `process.loadEnvFile` bawaan Node ≥ 20.12; di Node lebih lama, set variabel lewat shell).

## Deploy ke Vercel

```bash
cd integration-service
npx vercel                       # pertama kali: login & buat/tautkan proyek (root = folder ini)
npx vercel env add SIGAP_API_KEY       # pilih Production (dan Preview bila perlu)
npx vercel env add MATCHA_API_KEY
# opsional: SIGAP_API_URL, KKB_API_URL, MATCHA_API_URL
npx vercel --prod                # deploy production
```

Setiap file di `api/` otomatis menjadi fungsi serverless Node (`/api/health`, dst.). Root `/` diarahkan ke `/api/health`. Bukti pemanggilan bisa dilihat di **Vercel → Project → Logs** (setiap panggilan upstream dicetak sebagai satu baris JSON `"tipe":"panggilan-upstream"`) atau `npx vercel logs <url-deployment>`.

## Endpoint

Semua respons JSON, header `Access-Control-Allow-Origin: *`, pesan berbahasa Indonesia. **Kegagalan sebagian tetap HTTP 200** dengan data yang tersedia. Parameter salah → 400.

Setiap endpoint fitur menyertakan `sumber` per upstream:

```json
{ "status": "Online" | "Cache" | "Offline" | "Belum diatur", "cachedAt": "ISO (bila dari cache)", "pesan": "penjelasan", "detail": { "<endpoint>": { "status": "...", "pesan": "..." } } }
```

### `GET /api/health`

```bash
curl http://localhost:4000/api/health
```

```json
{
  "berhasil": true, "layanan": "sigap-integration-service", "status": "ok",
  "waktu": "...", "uptimeDetik": 12, "lingkungan": "lokal" | "vercel",
  "upstream": {
    "sigap":     { "nama": "...", "url": "...", "kunciDiatur": false, "status": "Offline", "terjangkau": false, "ms": 338, "httpStatus": 530, "pesan": "Layanan sedang offline (HTTP 530, ...)" },
    "kkb":       { "nama": "...", "url": "...", "status": "Online", "terjangkau": true, "ms": 288, "httpStatus": 200 },
    "nusajalur": { "nama": "...", "url": "...", "kunciDiatur": false, "status": "Belum diatur", "terjangkau": true, "ms": 250, "httpStatus": 403, "pesan": "..." }
  }
}
```

Probe berjalan paralel, timeout 4 detik, tanpa cache & tanpa retry. Status health: `Online` | `Offline` | `Belum diatur` | `Kunci ditolak`.

### `GET /api/siaga-acara?from=YYYY-MM-DD&to=YYYY-MM-DD&min_attendance=500`

Default: `from` = hari ini (WIB), `to` = +30 hari, `min_attendance` = 500.

```bash
curl "http://localhost:4000/api/siaga-acara?from=2026-12-01&to=2026-12-31&min_attendance=500"
```

```json
{
  "berhasil": true, "layanan": "Siaga Acara Budaya", "waktu": "...",
  "parameter": { "from": "2026-12-01", "to": "2026-12-31", "min_attendance": 500 },
  "sumber": { "kkb": { "status": "Online" }, "sigap": { "status": "Offline", "pesan": "...", "detail": { "faskes": {}, "stokSummary": {}, "hazardAlerts": {}, "cuaca": {} } } },
  "cuaca": { "suhu": 27, "curahHujanMm": 0, "kondisi": "...", "isCuacaEkstrem": false, "source": "...", "lastUpdated": "..." } | null,
  "jumlah": 1,
  "items": [{
    "acara": { "id", "nama", "deskripsi", "mulai", "selesai", "lokasiTeks", "lat", "lon", "setting", "perkiraanPengunjung", "tanggalPasti", "sumberUrl", "gambarUrl" },
    "faskesTerdekat": [{ "id", "nama", "jenis", "alamat", "telepon", "jamBuka", "isVerified", "lat", "lng", "jarakKm", "stokParacetamol", "kesegaranParacetamol", "stokOralit" }] | null,
    "bahayaSekitar":  [{ "id", "jenis", "lokasi", "deskripsi", "jumlahKonfirmasi", "waktuLapor", "jarakKm" }] | null,
    "kesiapan": { "skor": 0-100, "level": "Siap" | "Waspada" | "Rawan", "alasan": ["..."], "lengkap": true }
  }],
  "pesan": "(opsional) penjelasan bila ada data yang tidak tersedia"
}
```

- `faskesTerdekat`: 3 faskes SIGAP terdekat (haversine, km, urut naik) + status stok dari `stok-summary` (`null` = data stok tidak tersedia).
- `bahayaSekitar`: laporan bahaya **aktif** dalam radius 1,5 km.
- `null` berarti data sumber tidak tersedia (bukan "tidak ada").

**Aturan `kesiapan`** (`lib/skor.js → hitungKesiapanAcara`, mulai 100):

| Faktor | Pengurangan |
|---|---|
| Faskes terdekat > 2 km / > 5 km / tidak ada faskes | −20 / −35 / −35 |
| Tidak ada apotek (atau faskes) terdekat dengan paracetamol `Ada` | −20 |
| Tidak ada faskes terdekat dengan oralit `Ada` | −5 |
| Bahaya aktif ≤ 1,5 km | −15 per laporan (maks −30) |
| Acara outdoor + cuaca ekstrem / hujan > 5 mm / suhu ≥ 32 °C | −20 / −15 / −5 |
| Pengunjung > 3.000 / > 10.000 | −10 / −15 |

Level: ≥ 75 `Siap`, ≥ 50 `Waspada`, < 50 `Rawan`. Faktor yang datanya tidak tersedia **tidak ditebak**: dicatat di `alasan`, `lengkap:false`, dan level maksimal `Waspada`.

### `GET /api/jelajah-sehat?min_kcal=&max_kcal=`

```bash
curl "http://localhost:4000/api/jelajah-sehat?min_kcal=100&max_kcal=400"
```

```json
{
  "berhasil": true, "layanan": "Jalan Sehat Siaga", "waktu": "...",
  "parameter": { "min_kcal": 100, "max_kcal": 400 },
  "sumber": { "nusajalur": { "status": "...", "detail": { "measuredTrails": {}, "destinationsNearby": {} } }, "sigap": { "status": "...", "detail": { "faskes": {}, "hazardAlerts": {}, "cuaca": {} } } },
  "cuaca": { } | null,
  "jumlah": 1,
  "items": [{
    "jalur": { "id", "judul", "tema", "deskripsi", "kota", "kodeWilayah", "jarakKm", "estDurasiMenit", "estLangkah", "estKcal", "kesulitan", "targetKesehatan" },
    "waypoints": [{ "waypointId", "nama", "kategori", "lat", "lon", "umkmNama", "promo" }] | null,
    "faskesTerdekat": { "id", "nama", "jenis", "alamat", "telepon", "jarakKm" } | null,
    "bahayaSekitar": [{ "id", "jenis", "lokasi", "deskripsi", "dekatTitik", "jarakM" }] | null,
    "rekomendasi": { "level": "Aman dijalani" | "Hati-hati" | "Tunda dulu", "alasan": ["..."], "bawaan": ["Air minum", "Oralit", "..."], "lengkap": true }
  }],
  "pesan": "(opsional)"
}
```

- Waypoint diambil **sekali** dari `destinations-nearby` (pusat Bandung −6.9147, 107.6098, radius 15 km) lalu dikelompokkan per `trail_id`.
- `faskesTerdekat`: faskes SIGAP terdekat dari waypoint pertama jalur.
- `bahayaSekitar`: bahaya aktif dalam 500 m dari waypoint mana pun.

**Aturan `rekomendasi`** (`lib/skor.js → hitungRekomendasiJalur`, jalur dianggap outdoor): cuaca ekstrem atau hujan > 5 mm → `Tunda dulu`; hujan ringan, suhu ≥ 30 °C, bahaya sekitar, faskes > 2 km, jalur sulit, atau data belum lengkap → `Hati-hati`. `bawaan`: selalu `Air minum`; `Oralit` bila kcal > 250 atau suhu ≥ 30 °C; topi bila panas; payung/jas hujan bila hujan.

### `GET /api/log`

```bash
curl http://localhost:4000/api/log
```

```json
{
  "berhasil": true, "waktu": "...", "catatan": "...", "jumlah": 17,
  "items": [{ "waktu": "...", "upstream": "sigap" | "kkb" | "nusajalur", "url": "https://... (tanpa kunci)", "status": 200 | 530 | "timeout" | "network" | "tanpa-kunci", "ms": 95, "hasil": "ok" | "cache" | "gagal", "pesan": "(bila gagal)" }]
}
```

50 catatan terakhir (terbaru dulu). Kunci API tidak pernah dicatat (dikirim lewat header; parameter URL bernama `*key*`/`token` disamarkan).

## Ketahanan terhadap gangguan

| Kondisi | Perilaku | `sumber.status` / `pesan` |
|---|---|---|
| Respons normal | Data dipakai & disimpan di cache | `Online` |
| Permintaan ulang < 60 detik | Disajikan langsung dari cache segar (tanpa memanggil upstream) | `Online` + `cachedAt` |
| Upstream lambat (> 4,5 dtk) | Dibatalkan (`AbortSignal.timeout`), **tidak** di-retry agar fungsi tetap < batas waktu | `Cache` (bila ada cache ≤ 24 jam) atau `Offline` — "Waktu tunggu habis" |
| Galat jaringan / DNS | 1× retry (jeda 300 ms) | `Cache`/`Offline` — "Tidak dapat terhubung" |
| HTTP 5xx (mis. 530 Cloudflare 1033 saat STB mati) | 1× retry | `Cache`/`Offline` — "Layanan sedang offline / bermasalah" |
| HTTP 429 | 1× retry menghormati `Retry-After` (maks 2 dtk) | `Cache`/`Offline` — "Terlalu banyak permintaan" |
| HTTP 401/403 | Tidak di-retry | `Cache`/`Offline` — "Kunci ditolak" |
| HTTP 4xx lain | Tidak di-retry | `Cache`/`Offline` — "Permintaan ditolak (HTTP x)" |
| API key belum diisi | Upstream tidak dipanggil | `Belum diatur` |
| Semua sumber gagal & belum ada cache | HTTP 200, `items: []` / nilai `null`, tanpa data karangan | `Offline` + `pesan` |

Hasil dari cache selalu diberi label `cachedAt`; skor/rekomendasi yang dihitung tanpa sebagian data ditandai `lengkap:false`.

### Catatan: cache di Vercel bersifat per-instance

Cache & ring buffer log disimpan **di memori proses**. Di Vercel, fungsi serverless berjalan di instance sementara: tiap instance punya cache/log sendiri, dan semuanya hilang saat instance dimatikan atau *cold start*. Artinya fallback cache hanya berlaku bila instance yang sama sebelumnya pernah berhasil mengambil data. Log permanen tetap tersedia di Vercel Runtime Logs. Untuk cache bersama lintas instance, dapat ditambahkan penyimpanan eksternal (mis. Redis) — sengaja tidak dipakai agar layanan tetap tanpa dependensi.
